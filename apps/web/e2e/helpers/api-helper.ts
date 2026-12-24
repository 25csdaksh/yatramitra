export const E2E_API_BASE = 'http://localhost:5050/api/v1';

export const TEST_ACCOUNTS = {
  customer: {
    email: 'traveller@yatramitra.in',
    password: 'Travel@Yatra2026!',
  },
  admin: {
    email: 'admin@yatramitra.in',
    password: 'Admin@Yatra2026!',
  },
};

export async function apiCreateTestUser(params: {
  fullName: string;
  email: string;
  password: string;
}): Promise<{ email: string; password: string; accessToken: string; demoVerificationToken?: string }> {
  const res = await fetch(`${E2E_API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const body = (await res.json()) as {
    success: boolean;
    data: { accessToken: string; demoVerificationToken?: string };
  };
  return {
    email: params.email,
    password: params.password,
    accessToken: body.data?.accessToken ?? '',
    demoVerificationToken: body.data?.demoVerificationToken,
  };
}

export async function waitForAppReady(url = `${E2E_API_BASE}/health`) {
  const res = await fetch(url);
  return res.ok;
}
