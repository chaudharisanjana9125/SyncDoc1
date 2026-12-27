
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  profilePicture: string;
  authProvider: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
}

interface APIResponse<T> {
  success: boolean;
  message?: string;
  data: T;
}

const API_BASE_URL = "/api/auth";

export const authService = {
  googleLogin: async (idToken: string): Promise<AuthResponse> => {
    const response = await fetch(`${API_BASE_URL}/google`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ idToken }),
    });

    const result = (await response.json()) as APIResponse<AuthResponse>;

    if (!response.ok || !result.success) {
      throw new Error(result.message || "Google login failed");
    }

    return result.data;
  },
};
