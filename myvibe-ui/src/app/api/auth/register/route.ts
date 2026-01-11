import { NextRequest, NextResponse } from 'next/server';
import { createUser, validateLicenseKeyFormat } from '@/lib/auth/users';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { name, email, password, licenseKey } = body;

    // Validate required fields
    if (!name || !email || !password || !licenseKey) {
      return NextResponse.json(
        { error: 'Name, email, password, and license key are required' },
        { status: 400 }
      );
    }

    // Validate name
    if (name.trim().length < 2) {
      return NextResponse.json(
        { error: 'Name must be at least 2 characters' },
        { status: 400 }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: 'Invalid email format' },
        { status: 400 }
      );
    }

    // Validate password length
    if (password.length < 6) {
      return NextResponse.json(
        { error: 'Password must be at least 6 characters' },
        { status: 400 }
      );
    }

    // Validate license key format (basic check - full validation via MCP)
    if (!validateLicenseKeyFormat(licenseKey)) {
      return NextResponse.json(
        { error: 'Invalid license key format. Must start with MV-' },
        { status: 400 }
      );
    }

    // Create user via MCP (validates license, creates user, links license)
    const user = await createUser(email, password, licenseKey, name.trim());

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
      license: user.license,
    });
  } catch (error) {
    console.error('Registration error:', error);
    const message = error instanceof Error ? error.message : 'Registration failed';
    return NextResponse.json(
      { error: message },
      { status: 400 }
    );
  }
}
