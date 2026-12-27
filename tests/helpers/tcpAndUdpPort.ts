import dgram from 'dgram';
import { once } from 'events';
import type { Server } from 'http';
import type { AddressInfo } from 'net';

// Windows reserves UDP ports in blocks of 100 and hands out TCP ports nearly in order, so the
// next few ports tend to be refused too.
const MAX_ATTEMPTS = 300;

const isRefusedPort = (error: unknown) =>
  ['EACCES', 'EADDRINUSE'].includes((error as NodeJS.ErrnoException).code ?? '');

/** Starts the server on a 127.0.0.1 port that is free for UDP too, and binds a socket to that. */
export async function listenOnTcpAndUdp(
  server: Server,
  maxAttempts = MAX_ATTEMPTS,
): Promise<{ port: number; udp: dgram.Socket }> {
  let refusal: unknown;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const { port } = server.address() as AddressInfo;

    const udp = dgram.createSocket('udp4');
    try {
      udp.bind(port, '127.0.0.1');
      await once(udp, 'listening');
      return { port, udp };
    } catch (error) {
      udp.close();
      server.close();
      await once(server, 'close');
      if (!isRefusedPort(error)) throw error;
      refusal = error;
    }
  }
  throw new Error(`No port was free for both TCP and UDP in ${maxAttempts} attempts: ${refusal}`);
}
