import axios from 'axios';
import { LoginRequestDto, LoginResponseDto, RegisterRequestDto } from '@common/interfaces/gateway/authorizer';

export interface TestUserCredentials {
  email: string;
}

export const getAccessToken = async (): Promise<{
  accessToken: string;
  refreshToken: string;
  user: TestUserCredentials;
}> => {
  const testEmail = `test${Date.now()}@example.com`;
  const testPassword = 'Password@123';

  const registerPayload: RegisterRequestDto = {
    firstName: 'Test',
    lastName: 'User',
    email: testEmail,
    password: testPassword,
  };

  await axios.post('/authorizer/register', registerPayload);

  const loginPayload: LoginRequestDto = { username: testEmail, password: testPassword };
  const res = await axios.post<{ data: LoginResponseDto }>('/authorizer/login', loginPayload);
  const { accessToken, refreshToken } = res.data.data;
  if (!accessToken || !refreshToken) {
    throw new Error('No access/refresh token received');
  }
  return { accessToken, refreshToken, user: { email: testEmail } };
};
