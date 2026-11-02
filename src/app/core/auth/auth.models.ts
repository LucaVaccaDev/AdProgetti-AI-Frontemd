export interface User {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  enabled: boolean;
  roles: string[];
}

export interface TokenResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: User;
}

export interface MeResponse {
  user: User;
  permissions: string[];
}
