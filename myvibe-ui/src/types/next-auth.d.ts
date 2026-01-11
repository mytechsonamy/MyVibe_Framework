import 'next-auth';
import 'next-auth/jwt';

declare module 'next-auth' {
  interface User {
    id: string;
    email: string;
    name?: string;
    licenseKey?: string;
    licenseType?: string;
    maxProjects?: number;
  }

  interface Session {
    user: {
      id: string;
      email: string;
      name?: string;
      licenseKey?: string;
      licenseType?: string;
      maxProjects?: number;
    };
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    userId: string;
    licenseKey?: string;
    licenseType?: string;
    maxProjects?: number;
  }
}
