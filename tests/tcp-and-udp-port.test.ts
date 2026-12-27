import type { Socket } from 'dgram';
import http, { type Server } from 'http';
import type { AddressInfo } from 'net';
import { listenOnTcpAndUdp } from './helpers/tcpAndUdpPort';

const closed = (closable: Server | Socket) => new Promise<void>((resolve) => closable.close(() => resolve()));

describe('listenOnTcpAndUdp', () => {
  let server: Server;
  let takenPort: number;
  let udpHolder: Socket;

  /** Makes the server's next listens land on the port whose UDP side is taken. */
  function landOnTakenPort(times: number) {
    const listen = server.listen.bind(server);
    const spy = jest.spyOn(server, 'listen');
    for (let i = 0; i < times; i++) {
      spy.mockImplementationOnce(((_port: number, host: string) => listen(takenPort, host)) as typeof server.listen);
    }
  }

  beforeEach(async () => {
    const first = http.createServer();
    ({ port: takenPort, udp: udpHolder } = await listenOnTcpAndUdp(first));
    await closed(first);
    server = http.createServer();
  });

  afterEach(async () => {
    await closed(udpHolder);
    if (server.listening) await closed(server);
  });

  it('listens on one port for both', async () => {
    const { port, udp } = await listenOnTcpAndUdp(server);

    expect((server.address() as AddressInfo).port).toBe(port);
    expect(udp.address().port).toBe(port);
    await closed(udp);
  });

  it('moves to another port when the UDP one is refused', async () => {
    landOnTakenPort(2);

    const { port, udp } = await listenOnTcpAndUdp(server);

    expect(port).not.toBe(takenPort);
    expect((server.address() as AddressInfo).port).toBe(port);
    expect(udp.address().port).toBe(port);
    await closed(udp);
  });

  it('gives up with the reason, leaving nothing listening', async () => {
    landOnTakenPort(3);

    await expect(listenOnTcpAndUdp(server, 3)).rejects.toThrow(/No port was free for both TCP and UDP in 3 attempts.*EADDRINUSE/);
    expect(server.listening).toBe(false);
  });
});
