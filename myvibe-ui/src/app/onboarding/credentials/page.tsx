'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Sparkles,
  Bot,
  Cpu,
  GitBranch,
  Figma,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ArrowRight,
} from 'lucide-react';

interface Integration {
  id: string;
  name: string;
  icon: React.ElementType;
  iconColor: string;
  required: boolean;
  status: 'connected' | 'not_connected' | 'testing' | 'error';
  apiKey: string;
  description: string;
}

export default function CredentialsPage() {
  const router = useRouter();
  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});

  const [integrations, setIntegrations] = useState<Integration[]>([
    {
      id: 'claude',
      name: 'Claude API',
      icon: Sparkles,
      iconColor: 'text-orange-500',
      required: true,
      status: 'not_connected',
      apiKey: '',
      description: 'Required for AI-powered features and content generation',
    },
    {
      id: 'openai',
      name: 'OpenAI API',
      icon: Bot,
      iconColor: 'text-green-500',
      required: false,
      status: 'not_connected',
      apiKey: '',
      description: 'For ChatGPT integration and code review',
    },
    {
      id: 'gemini',
      name: 'Gemini API',
      icon: Cpu,
      iconColor: 'text-blue-500',
      required: false,
      status: 'not_connected',
      apiKey: '',
      description: 'For Google Gemini AI capabilities',
    },
    {
      id: 'git',
      name: 'Git',
      icon: GitBranch,
      iconColor: 'text-orange-600',
      required: false,
      status: 'connected',
      apiKey: '',
      description: 'Version control integration',
    },
    {
      id: 'figma',
      name: 'Figma',
      icon: Figma,
      iconColor: 'text-purple-500',
      required: false,
      status: 'not_connected',
      apiKey: '',
      description: 'Design collaboration and preview',
    },
  ]);

  const updateIntegration = (id: string, updates: Partial<Integration>) => {
    setIntegrations(prev =>
      prev.map(int => (int.id === id ? { ...int, ...updates } : int))
    );
  };

  const testConnection = async (id: string) => {
    updateIntegration(id, { status: 'testing' });

    // Simulate API test
    await new Promise(resolve => setTimeout(resolve, 1500));

    const integration = integrations.find(i => i.id === id);
    if (integration?.apiKey.startsWith('sk-')) {
      updateIntegration(id, { status: 'connected' });
    } else if (integration?.apiKey.length && integration.apiKey.length > 10) {
      updateIntegration(id, { status: 'connected' });
    } else {
      updateIntegration(id, { status: 'error' });
    }
  };

  const toggleShowKey = (id: string) => {
    setShowKeys(prev => ({ ...prev, [id]: !prev[id] }));
  };

  const canContinue = integrations.filter(i => i.required).every(i => i.status === 'connected');

  const handleContinue = () => {
    router.push('/dashboard');
  };

  const requiredIntegrations = integrations.filter(i => i.required);
  const optionalIntegrations = integrations.filter(i => !i.required);

  const StatusIcon = ({ status }: { status: Integration['status'] }) => {
    switch (status) {
      case 'connected':
        return <CheckCircle2 className="w-5 h-5 text-green-500" />;
      case 'error':
        return <AlertCircle className="w-5 h-5 text-red-500" />;
      case 'testing':
        return <Loader2 className="w-5 h-5 text-blue-500 animate-spin" />;
      default:
        return <div className="w-5 h-5 rounded-full border-2 border-gray-300" />;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 py-12 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
        <Card className="shadow-xl">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl font-bold text-gray-900">Connect Your Tools</CardTitle>
            <CardDescription className="text-gray-600">
              Connect your own API keys to unlock the full potential of MyVibe.
              Your credentials are stored securely and never shared.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-8">
            {/* Required Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-gray-900">Required</h3>
                <Badge variant="secondary" className="text-xs">1 service</Badge>
              </div>

              {requiredIntegrations.map(integration => {
                const Icon = integration.icon;
                return (
                  <Card key={integration.id} className="border-2">
                    <CardContent className="p-4 space-y-4">
                      <div className="flex items-start gap-3">
                        <div className={`p-2 rounded-lg bg-gray-100 ${integration.iconColor}`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-gray-900">{integration.name}</span>
                            <Badge variant="destructive" className="text-xs">Required</Badge>
                          </div>
                          <p className="text-sm text-gray-500 mt-0.5">{integration.description}</p>
                        </div>
                        <StatusIcon status={integration.status} />
                      </div>

                      <div className="space-y-2">
                        <Label htmlFor={`${integration.id}-key`}>API Key</Label>
                        <div className="flex gap-2">
                          <div className="relative flex-1">
                            <Input
                              id={`${integration.id}-key`}
                              type={showKeys[integration.id] ? 'text' : 'password'}
                              placeholder="sk-ant-..."
                              value={integration.apiKey}
                              onChange={(e) => updateIntegration(integration.id, { apiKey: e.target.value })}
                              className="pr-10"
                            />
                            <button
                              type="button"
                              onClick={() => toggleShowKey(integration.id)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                            >
                              {showKeys[integration.id] ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                          <Button
                            variant="outline"
                            onClick={() => testConnection(integration.id)}
                            disabled={!integration.apiKey || integration.status === 'testing'}
                          >
                            {integration.status === 'testing' ? 'Testing...' : 'Test Connection'}
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>

            {/* Optional Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-gray-900">Optional</h3>
                <Badge variant="secondary" className="text-xs">4 services</Badge>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {optionalIntegrations.map(integration => {
                  const Icon = integration.icon;
                  return (
                    <Card key={integration.id} className="border">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`p-2 rounded-lg bg-gray-100 ${integration.iconColor}`}>
                              <Icon className="w-4 h-4" />
                            </div>
                            <div>
                              <div className="font-medium text-gray-900 text-sm">{integration.name}</div>
                              <Badge variant="outline" className="text-xs mt-1">Optional</Badge>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {integration.status === 'connected' ? (
                              <>
                                <span className="w-2 h-2 bg-green-500 rounded-full" />
                                <span className="text-xs text-green-600">Connected</span>
                              </>
                            ) : (
                              <>
                                <span className="w-2 h-2 bg-gray-300 rounded-full" />
                                <span className="text-xs text-gray-500">Not connected</span>
                              </>
                            )}
                            <Button size="sm" variant={integration.status === 'connected' ? 'outline' : 'default'}>
                              {integration.status === 'connected' ? 'Configure' : 'Connect'}
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between pt-4 border-t">
              <Button variant="ghost" onClick={() => router.push('/onboarding/project')}>
                Back
              </Button>
              <div className="flex items-center gap-3">
                <Button variant="outline" onClick={handleContinue}>
                  Skip for Now
                </Button>
                <Button
                  onClick={handleContinue}
                  disabled={!canContinue}
                  className="gap-2 bg-blue-600 hover:bg-blue-700"
                >
                  Save & Continue
                  <ArrowRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
