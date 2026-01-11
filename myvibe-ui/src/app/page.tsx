'use client';

import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Shield, Sparkles, GitBranch, Users, Loader2 } from 'lucide-react';

export default function LandingPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  // Redirect to projects if already logged in
  useEffect(() => {
    if (status === 'authenticated') {
      router.push('/projects');
    }
  }, [status, router]);

  if (status === 'loading') {
    return (
      <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100">
      {/* Hero Section */}
      <div className="flex items-center justify-center min-h-screen p-4">
        <div className="w-full max-w-4xl">
          <Card className="shadow-xl">
            <CardHeader className="text-center pb-2">
              {/* Logo */}
              <div className="w-20 h-20 bg-blue-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
                <Shield className="w-10 h-10 text-white" />
              </div>

              <CardTitle className="text-3xl font-bold text-gray-900">MyVibe</CardTitle>
              <CardDescription className="text-lg text-gray-600 mt-2">
                AI-Orchestrated Product & SDLC Operating System
              </CardDescription>
            </CardHeader>

            <CardContent className="space-y-8">
              {/* Features */}
              <div className="grid md:grid-cols-3 gap-6 py-6">
                <div className="text-center p-4">
                  <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center mx-auto mb-3">
                    <Sparkles className="w-6 h-6 text-purple-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">AI Consensus</h3>
                  <p className="text-sm text-gray-500 mt-1">
                    Multi-agent AI collaboration for better decisions
                  </p>
                </div>
                <div className="text-center p-4">
                  <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mx-auto mb-3">
                    <GitBranch className="w-6 h-6 text-blue-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Full SDLC</h3>
                  <p className="text-sm text-gray-500 mt-1">
                    From requirements to deployment
                  </p>
                </div>
                <div className="text-center p-4">
                  <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center mx-auto mb-3">
                    <Users className="w-6 h-6 text-green-600" />
                  </div>
                  <h3 className="font-semibold text-gray-900">Human-in-Loop</h3>
                  <p className="text-sm text-gray-500 mt-1">
                    You stay in control of all decisions
                  </p>
                </div>
              </div>

              {/* CTA Buttons */}
              <div className="flex flex-col sm:flex-row gap-4 max-w-md mx-auto">
                <Button asChild className="flex-1 bg-blue-600 hover:bg-blue-700 h-12 text-base">
                  <Link href="/auth/login">Sign In</Link>
                </Button>
                <Button asChild variant="outline" className="flex-1 h-12 text-base">
                  <Link href="/auth/register">Create Account</Link>
                </Button>
              </div>

              {/* Help Link */}
              <p className="text-center text-sm text-gray-500 pt-4">
                Need help? Contact{' '}
                <a href="mailto:support@myvibe.com" className="text-blue-600 hover:underline">
                  support@myvibe.com
                </a>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
