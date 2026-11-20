export type TestUser = {
  email: string;
  password: string;
};

export const adminUser: TestUser = {
  email: process.env.E2E_ADMIN_EMAIL ?? 'e2e-admin@example.com',
  password: process.env.E2E_ADMIN_PASSWORD ?? 'E2e-Passw0rd!2026',
};

export const operatorUser: TestUser = {
  email: process.env.E2E_OPERATOR_EMAIL ?? 'e2e-operator@example.com',
  password: process.env.E2E_OPERATOR_PASSWORD ?? 'E2e-Passw0rd!2026',
};

export const viewerUser: TestUser = {
  email: process.env.E2E_VIEWER_EMAIL ?? 'e2e-viewer@example.com',
  password: process.env.E2E_VIEWER_PASSWORD ?? 'E2e-Passw0rd!2026',
};

export const testUser = adminUser;
