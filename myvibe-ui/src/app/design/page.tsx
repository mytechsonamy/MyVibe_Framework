'use client';

import { useState } from 'react';
import { AppLayout } from '@/components/layout';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  RefreshCw,
  X,
  Check,
  MessageSquare,
} from 'lucide-react';

function RightPanel() {
  return (
    <div className="space-y-6">
      {/* Design Principles */}
      <div>
        <h3 className="font-semibold text-gray-900 mb-3">Design Principles</h3>
        <div className="space-y-2">
          {[
            { label: 'Consistent color system', checked: true },
            { label: 'Responsive layout', checked: true },
            { label: 'Clear visual hierarchy', checked: true },
            { label: 'Proper spacing', checked: false },
            { label: 'Typography consistency', checked: true },
          ].map((item, i) => (
            <div key={i} className="flex items-center gap-2">
              {item.checked ? (
                <CheckCircle2 className="w-4 h-4 text-green-500" />
              ) : (
                <div className="w-4 h-4 rounded-full border-2 border-gray-300" />
              )}
              <span className={`text-sm ${item.checked ? 'text-gray-700' : 'text-gray-500'}`}>
                {item.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Accessibility Issues */}
      <div>
        <h3 className="font-semibold text-gray-900 mb-3">Accessibility Issues</h3>
        <div className="space-y-2">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-orange-500 mt-0.5" />
            <span className="text-sm text-gray-700">Low contrast on primary button</span>
          </div>
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 text-orange-500 mt-0.5" />
            <span className="text-sm text-gray-700">Missing alt text on images</span>
          </div>
          <div className="flex items-start gap-2">
            <XCircle className="w-4 h-4 text-red-500 mt-0.5" />
            <span className="text-sm text-gray-700">Small touch targets (&lt; 44px)</span>
          </div>
        </div>
      </div>

      {/* Review Comments */}
      <div>
        <div className="flex items-center gap-2 mb-3">
          <MessageSquare className="w-4 h-4 text-gray-500" />
          <h3 className="font-semibold text-gray-900">Review Comments</h3>
        </div>
        <div className="space-y-3">
          <Card>
            <CardContent className="p-3">
              <div className="flex items-start gap-2">
                <Avatar className="w-6 h-6">
                  <AvatarFallback className="text-xs bg-blue-100 text-blue-700">SC</AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-900">Sarah Chen</span>
                    <span className="text-xs text-gray-400">2 hours ago</span>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">
                    The color scheme looks great, but we should increase the contrast ratio for the primary buttons.
                  </p>
                  <Button variant="link" size="sm" className="text-blue-600 p-0 h-auto text-xs">
                    Reply
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3">
              <div className="flex items-start gap-2">
                <Avatar className="w-6 h-6">
                  <AvatarFallback className="text-xs bg-green-100 text-green-700">MJ</AvatarFallback>
                </Avatar>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-gray-900">Mike Johnson</span>
                    <span className="text-xs text-gray-400">1 hour ago</span>
                  </div>
                  <p className="text-sm text-gray-600 mt-1">
                    Agreed. I&apos;ll update this in the next iteration.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
        <div className="mt-3">
          <textarea
            placeholder="Add a comment..."
            className="w-full text-sm border rounded-lg p-2 resize-none h-16"
          />
          <Button size="sm" className="mt-2 gap-1 bg-blue-600 hover:bg-blue-700">
            <MessageSquare className="w-3 h-3" />
            Post Comment
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function DesignPage() {
  const [selectedVersion, setSelectedVersion] = useState('v2');

  return (
    <AppLayout
      title="Design Workspace"
      subtitle="Review and guide the design process"
      rightPanel={<RightPanel />}
    >
      <div className="space-y-6">
        {/* Version Selector */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-sm text-gray-500">Design Iteration</span>
            <Select value={selectedVersion} onValueChange={setSelectedVersion}>
              <SelectTrigger className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="v1">Version 1</SelectItem>
                <SelectItem value="v2">Version 2</SelectItem>
                <SelectItem value="v3">Version 3 (Draft)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Figma Preview */}
        <Card className="overflow-hidden">
          <div className="bg-gray-100 p-2 flex items-center gap-2 border-b">
            <div className="flex gap-1.5">
              <div className="w-3 h-3 rounded-full bg-red-400" />
              <div className="w-3 h-3 rounded-full bg-yellow-400" />
              <div className="w-3 h-3 rounded-full bg-green-400" />
            </div>
            <span className="text-xs text-gray-500 ml-2">Figma Preview</span>
          </div>
          <CardContent className="p-0">
            <div className="h-96 bg-gray-50 flex items-center justify-center">
              <div className="text-center">
                <div className="w-full max-w-md mx-auto p-8">
                  {/* Mock Design Preview */}
                  <div className="bg-white rounded-lg shadow-lg p-6 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-blue-500 rounded-lg" />
                      <div className="h-4 w-24 bg-gray-200 rounded" />
                    </div>
                    <div className="space-y-2">
                      <div className="h-3 w-full bg-gray-100 rounded" />
                      <div className="h-3 w-3/4 bg-gray-100 rounded" />
                    </div>
                    <div className="flex gap-2">
                      <div className="h-8 w-20 bg-blue-500 rounded" />
                      <div className="h-8 w-20 bg-gray-200 rounded" />
                    </div>
                  </div>
                </div>
                <p className="text-sm text-gray-400 mt-4">Figma Embed Placeholder</p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Designer Info & Actions */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Avatar>
              <AvatarFallback className="bg-purple-100 text-purple-700">JD</AvatarFallback>
            </Avatar>
            <div>
              <div className="font-medium text-gray-900">John Doe</div>
              <div className="text-sm text-gray-500">Designer</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Button variant="outline" className="gap-2">
              <RefreshCw className="w-4 h-4" />
              Request Design Iteration
            </Button>
            <Button variant="destructive" className="gap-2">
              <X className="w-4 h-4" />
              Reject with Comment
            </Button>
            <Button className="gap-2 bg-green-600 hover:bg-green-700">
              <Check className="w-4 h-4" />
              Approve Design
            </Button>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
