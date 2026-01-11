'use client';

import { useSession } from 'next-auth/react';
import { AppLayout } from '@/components/layout';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Shield,
  Key,
  FolderOpen,
  Calendar,
  Crown,
  Sparkles,
  ArrowUpRight,
  CheckCircle2,
} from 'lucide-react';

const LICENSE_DETAILS = {
  TRIAL: {
    name: 'Trial',
    description: 'Perfect for trying out MyVibe',
    color: 'bg-gray-100 text-gray-700',
    borderColor: 'border-gray-200',
    icon: Sparkles,
    features: ['Up to 3 projects', '30-day trial period', 'Community support'],
  },
  PRO: {
    name: 'Pro',
    description: 'For professional developers',
    color: 'bg-blue-100 text-blue-700',
    borderColor: 'border-blue-200',
    icon: Shield,
    features: ['Up to 10 projects', '1-year license', 'Priority support', 'Advanced features'],
  },
  ENTERPRISE: {
    name: 'Enterprise',
    description: 'For teams and organizations',
    color: 'bg-purple-100 text-purple-700',
    borderColor: 'border-purple-200',
    icon: Crown,
    features: ['Unlimited projects', 'Custom duration', 'Dedicated support', 'Custom integrations', 'SLA guarantee'],
  },
};

export default function LicenseSettingsPage() {
  const { data: session, status } = useSession();

  const loading = status === 'loading';
  const licenseType = (session?.user?.licenseType as keyof typeof LICENSE_DETAILS) || 'TRIAL';
  const maxProjects = session?.user?.maxProjects || 3;
  const licenseKey = session?.user?.licenseKey || '';
  const licenseInfo = LICENSE_DETAILS[licenseType] || LICENSE_DETAILS.TRIAL;
  const LicenseIcon = licenseInfo.icon;

  // Mock project count - this would come from API in production
  const currentProjects = 1;
  const projectUsagePercent = Math.round((currentProjects / maxProjects) * 100);

  return (
    <AppLayout
      title="License Settings"
      subtitle="Manage your MyVibe license"
    >
      <div className="space-y-6 max-w-3xl">
        {/* Current License Card */}
        <Card className={`${licenseInfo.borderColor} border-2`}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 ${licenseInfo.color.split(' ')[0]} rounded-lg flex items-center justify-center`}>
                  <LicenseIcon className={`w-6 h-6 ${licenseInfo.color.split(' ')[1]}`} />
                </div>
                <div>
                  <CardTitle className="text-xl">
                    {loading ? (
                      <Skeleton className="h-6 w-32" />
                    ) : (
                      <>
                        {licenseInfo.name} License
                        <Badge className={`ml-2 ${licenseInfo.color}`}>
                          Active
                        </Badge>
                      </>
                    )}
                  </CardTitle>
                  <CardDescription>{licenseInfo.description}</CardDescription>
                </div>
              </div>
              {licenseType !== 'ENTERPRISE' && (
                <Button className="gap-2 bg-purple-600 hover:bg-purple-700">
                  Upgrade
                  <ArrowUpRight className="w-4 h-4" />
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-6">
              {/* License Key */}
              <div>
                <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
                  <Key className="w-4 h-4" />
                  License Key
                </div>
                {loading ? (
                  <Skeleton className="h-5 w-40" />
                ) : (
                  <code className="text-sm font-mono bg-gray-100 px-2 py-1 rounded">
                    {licenseKey ? `${licenseKey.slice(0, 8)}...${licenseKey.slice(-4)}` : 'N/A'}
                  </code>
                )}
              </div>

              {/* Project Limit */}
              <div>
                <div className="flex items-center gap-2 text-sm text-gray-500 mb-1">
                  <FolderOpen className="w-4 h-4" />
                  Project Limit
                </div>
                {loading ? (
                  <Skeleton className="h-5 w-24" />
                ) : (
                  <span className="font-semibold">
                    {maxProjects === 999 ? 'Unlimited' : `${currentProjects} / ${maxProjects}`}
                  </span>
                )}
              </div>
            </div>

            {/* Project Usage Progress */}
            {maxProjects !== 999 && !loading && (
              <div className="mt-6">
                <div className="flex items-center justify-between text-sm mb-2">
                  <span className="text-gray-600">Project Usage</span>
                  <span className="text-gray-500">{projectUsagePercent}%</span>
                </div>
                <Progress value={projectUsagePercent} className="h-2" />
              </div>
            )}
          </CardContent>
        </Card>

        {/* Features Card */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Included Features</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              {licenseInfo.features.map((feature, index) => (
                <div key={index} className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                  <span className="text-sm text-gray-700">{feature}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Upgrade Options */}
        {licenseType === 'TRIAL' && (
          <Card className="border-purple-200 bg-gradient-to-r from-purple-50 to-blue-50">
            <CardContent className="p-6">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
                  <Crown className="w-6 h-6 text-purple-600" />
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-900 mb-1">Upgrade to Pro</h3>
                  <p className="text-sm text-gray-600 mb-4">
                    Get access to more projects, priority support, and advanced features.
                  </p>
                  <div className="flex items-center gap-3">
                    <Button className="bg-purple-600 hover:bg-purple-700">
                      View Plans
                    </Button>
                    <Button variant="outline">
                      Contact Sales
                    </Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Account Info */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Account Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <div className="text-sm text-gray-500 mb-1">Email</div>
                {loading ? (
                  <Skeleton className="h-5 w-48" />
                ) : (
                  <span className="font-medium">{session?.user?.email || 'Not logged in'}</span>
                )}
              </div>
              <div>
                <div className="text-sm text-gray-500 mb-1">User ID</div>
                {loading ? (
                  <Skeleton className="h-5 w-64" />
                ) : (
                  <code className="text-sm font-mono bg-gray-100 px-2 py-1 rounded">
                    {session?.user?.id || 'N/A'}
                  </code>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </AppLayout>
  );
}
