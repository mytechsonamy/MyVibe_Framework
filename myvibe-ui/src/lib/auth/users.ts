// Dynamic import to avoid Edge Runtime issues
// MCP client uses Node.js APIs that aren't available in Edge Runtime
async function getMCPTool() {
  const { callMCPTool } = await import('@/lib/mcp/client');
  return callMCPTool;
}

// Response types from MCP
interface MCPUserResponse {
  success: boolean;
  error?: string;
  user?: {
    id: string;
    email: string;
    name?: string;
    createdAt?: string;
  };
  license?: {
    key?: string;
    type: string;
    maxProjects: number;
    expiresAt?: string;
    isActive?: boolean;
  };
}

interface MCPLoginResponse {
  success: boolean;
  error?: string;
  user?: {
    id: string;
    email: string;
    name?: string;
  };
  license?: {
    key: string;
    type: string;
    maxProjects: number;
    expiresAt?: string;
    isActive: boolean;
  };
}

interface MCPProjectLimitResponse {
  success: boolean;
  canCreate: boolean;
  currentCount: number;
  maxAllowed: number;
  remaining?: number;
  licenseType?: string;
  reason?: string;
}

export interface UserWithLicense {
  id: string;
  email: string;
  name?: string;
  license?: {
    key?: string;
    type: string;
    maxProjects: number;
    expiresAt?: string;
    isActive?: boolean;
  };
}

/**
 * Create a new user with license activation via MCP
 */
export async function createUser(
  email: string,
  password: string,
  licenseKey: string,
  name?: string
): Promise<UserWithLicense> {
  const callMCPTool = await getMCPTool();
  const result = await callMCPTool<MCPUserResponse>(
    'project-state',
    'state_create_user',
    { email, password, licenseKey, name }
  );

  if (!result.success || !result.user) {
    throw new Error(result.error || 'Failed to create user');
  }

  return {
    id: result.user.id,
    email: result.user.email,
    name: result.user.name,
    license: result.license,
  };
}

/**
 * Validate user login credentials via MCP
 * Returns user with license info if valid
 */
export async function validateLogin(
  email: string,
  password: string
): Promise<UserWithLicense | null> {
  try {
    const callMCPTool = await getMCPTool();
    const result = await callMCPTool<MCPLoginResponse>(
      'project-state',
      'state_validate_login',
      { email, password }
    );

    if (!result.success || !result.user) {
      return null;
    }

    return {
      id: result.user.id,
      email: result.user.email,
      name: result.user.name,
      license: result.license,
    };
  } catch (error) {
    console.error('Login validation error:', error);
    return null;
  }
}

/**
 * Get user by email via MCP
 */
export async function findUserByEmail(email: string): Promise<UserWithLicense | null> {
  try {
    const callMCPTool = await getMCPTool();
    const result = await callMCPTool<MCPUserResponse & { projectCount?: number }>(
      'project-state',
      'state_get_user',
      { email }
    );

    if (!result.success || !result.user) {
      return null;
    }

    return {
      id: result.user.id,
      email: result.user.email,
      name: result.user.name,
      license: result.license || undefined,
    };
  } catch (error) {
    console.error('Find user error:', error);
    return null;
  }
}

/**
 * Get user by ID via MCP
 */
export async function findUserById(userId: string): Promise<UserWithLicense | null> {
  try {
    const callMCPTool = await getMCPTool();
    const result = await callMCPTool<MCPUserResponse & { projectCount?: number }>(
      'project-state',
      'state_get_user',
      { userId }
    );

    if (!result.success || !result.user) {
      return null;
    }

    return {
      id: result.user.id,
      email: result.user.email,
      name: result.user.name,
      license: result.license || undefined,
    };
  } catch (error) {
    console.error('Find user by ID error:', error);
    return null;
  }
}

/**
 * Check if user can create a new project based on license limits
 */
export async function checkProjectLimit(userId: string): Promise<MCPProjectLimitResponse> {
  const callMCPTool = await getMCPTool();
  const result = await callMCPTool<MCPProjectLimitResponse>(
    'project-state',
    'state_check_project_limit',
    { userId }
  );

  return result;
}

/**
 * Validate license key format
 * Note: Full validation is done server-side via MCP
 */
export function validateLicenseKeyFormat(licenseKey: string): boolean {
  return licenseKey.startsWith('MV-') && licenseKey.length >= 5;
}
