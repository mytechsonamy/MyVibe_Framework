'use client';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { ChevronDown, Bell, Shield, Building2, LogOut, User, Settings, Crown, Sparkles, Key } from 'lucide-react';
import { useAuth } from '@/hooks';
import Link from 'next/link';

interface HeaderProps {
  title?: string;
  subtitle?: string;
}

export function Header({ title, subtitle }: HeaderProps) {
  const { user, signOut } = useAuth();

  // Get user initials from email
  const userInitials = user?.email
    ? user.email.substring(0, 2).toUpperCase()
    : 'U';

  // Get display name from email (part before @)
  const displayName = user?.email
    ? user.email.split('@')[0]
    : 'User';

  return (
    <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6">
      {/* Left: Page Title */}
      <div>
        {title && <h1 className="text-xl font-semibold text-gray-900">{title}</h1>}
        {subtitle && <p className="text-sm text-gray-500">{subtitle}</p>}
      </div>

      {/* Right: Actions */}
      <div className="flex items-center gap-4">
        {/* Environment Badge */}
        <Badge variant="outline" className="gap-1.5 text-green-700 border-green-200 bg-green-50">
          <Building2 className="w-3.5 h-3.5" />
          Enterprise
        </Badge>

        {/* License Badge */}
        {user?.licenseType && (
          <Link href="/settings/license">
            <Badge
              variant="outline"
              className={`gap-1.5 cursor-pointer hover:opacity-80 transition-opacity ${
                user.licenseType === 'ENTERPRISE'
                  ? 'text-purple-700 border-purple-200 bg-purple-50'
                  : user.licenseType === 'PRO'
                    ? 'text-blue-700 border-blue-200 bg-blue-50'
                    : 'text-gray-700 border-gray-200 bg-gray-50'
              }`}
            >
              {user.licenseType === 'ENTERPRISE' ? (
                <Crown className="w-3.5 h-3.5" />
              ) : user.licenseType === 'PRO' ? (
                <Shield className="w-3.5 h-3.5" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              {user.licenseType}
            </Badge>
          </Link>
        )}

        {/* Notifications */}
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="w-5 h-5 text-gray-600" />
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-[10px] text-white flex items-center justify-center">
            2
          </span>
        </Button>

        {/* User Menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="gap-2 pl-2 pr-3">
              <Avatar className="w-8 h-8">
                <AvatarFallback className="bg-blue-100 text-blue-700 text-sm">
                  {userInitials}
                </AvatarFallback>
              </Avatar>
              <span className="text-sm font-medium text-gray-700">{displayName}</span>
              <ChevronDown className="w-4 h-4 text-gray-500" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <div className="px-2 py-1.5 text-sm text-gray-500">
              {user?.email}
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <Link href="/projects" className="flex items-center gap-2 cursor-pointer">
                <User className="w-4 h-4" />
                My Projects
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href="/settings/license" className="flex items-center gap-2 cursor-pointer">
                <Key className="w-4 h-4" />
                License Settings
              </Link>
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-red-600 gap-2 cursor-pointer"
              onClick={signOut}
            >
              <LogOut className="w-4 h-4" />
              Sign Out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
