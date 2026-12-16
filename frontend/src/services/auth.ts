import { api } from './api';
import { errorText } from '@/utils/format';
export const signIn = (values: Record<string, FormDataEntryValue>) => api('/staff/auth/login', values);
export const changePassword = (values: Record<string, FormDataEntryValue>) =>
  api('/staff/auth/change-password', values);
export const markActive = () => api('/staff/auth/me');
export async function signOut() {
  try {
    await api('/staff/auth/logout', {});
    location.replace('/staff/login');
  } catch (e) {
    window.alert(errorText(e));
  }
}
