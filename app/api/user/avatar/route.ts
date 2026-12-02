import { NextRequest, NextResponse } from "next/server";
import dbConnect from "@/lib/db/mongoose";
import { getAuthUserId } from "@/lib/auth/jwt";
import User from "@/models/user";
import { ClientError } from "@/lib/convert/errors";
import { JSON_BODY_LIMIT_BYTES, readJsonRequest } from "@/lib/http/read-upload";
import { isRateLimited, tooManyRequests } from '@/lib/http/rate-limit';
import { storedAvatarDataUrl } from '@/lib/image/avatar';
import { MAX_AVATAR_DATA_URL_LENGTH } from '@/lib/image/avatar-limits';

// The image and room for the rest of the object around it.
const MAX_BODY_BYTES = MAX_AVATAR_DATA_URL_LENGTH + JSON_BODY_LIMIT_BYTES;

export async function POST(req: NextRequest) {
  if (isRateLimited(req.headers)) return tooManyRequests();

  try {
    await dbConnect();
    const userId = await getAuthUserId(req);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { base64Image } = (await readJsonRequest(req, MAX_BODY_BYTES)) as { base64Image?: unknown };
    if (!base64Image) {
      return NextResponse.json({ error: 'No image provided' }, { status: 400 });
    }
    const avatar = await storedAvatarDataUrl(base64Image);

    const user = await User.findById(userId);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    user.image = avatar;
    await user.save();

    return NextResponse.json({ 
      message: 'Avatar updated successfully', 
      image: user.image 
    });

  } catch (error) {
    if (error instanceof ClientError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error('Avatar Update Error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
