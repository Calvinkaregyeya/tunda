// Who is calling: what the access token says, once AuthGuard has checked it.
export interface AuthUser {
  id: string;
  email: string;
}

// A user as the API returns it: never the password hash.
export interface PublicUser {
  id: string;
  email: string;
  name: string;
  createdAt: Date;
}
