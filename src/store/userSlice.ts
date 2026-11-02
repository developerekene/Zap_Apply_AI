import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface UserProfile {
  firstName: string;
  lastName: string;
  email: string;
  registrationDate: string;
  membershipTier: 'silver' | 'gold' | 'platinum';
  avatarUrl?: string;
  provider?: 'email' | 'google' | 'facebook';
}

export interface UserState {
  isAuthenticated: boolean;
  user: UserProfile | null;
}

// Helper to get today's date formatted
const getFormattedDeviceDate = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// Load initial state from LocalStorage if available
const loadInitialState = (): UserState => {
  try {
    const saved = localStorage.getItem('zap_user_auth');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && typeof parsed.isAuthenticated === 'boolean') {
        return parsed;
      }
    }
  } catch (e) {
    console.error('Failed to load user auth state:', e);
  }
  return {
    isAuthenticated: false,
    user: null,
  };
};

const initialState: UserState = loadInitialState();

export const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    loginUser: (
      state,
      action: PayloadAction<{
        email: string;
        firstName?: string;
        lastName?: string;
        provider?: 'email' | 'google' | 'facebook';
        avatarUrl?: string;
      }>
    ) => {
      const { email, firstName, lastName, provider = 'email', avatarUrl } = action.payload;
      
      // If user is already existing in state with same email, retain registration date
      const existingDate = state.user?.email === email ? state.user.registrationDate : getFormattedDeviceDate();
      const existingTier = state.user?.email === email ? state.user.membershipTier : 'silver';

      // Derive first and last name if provided or fallback from email
      const fName = firstName || email.split('@')[0].split('.')[0] || 'User';
      const lName = lastName || (email.split('@')[0].split('.')[1] ? email.split('@')[0].split('.')[1] : 'Member');

      state.isAuthenticated = true;
      state.user = {
        firstName: fName.charAt(0).toUpperCase() + fName.slice(1),
        lastName: lName.charAt(0).toUpperCase() + lName.slice(1),
        email: email.toLowerCase(),
        registrationDate: existingDate,
        membershipTier: existingTier,
        provider,
        avatarUrl: avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(email)}`
      };

      try {
        localStorage.setItem('zap_user_auth', JSON.stringify(state));
      } catch (e) {}
    },

    signupUser: (
      state,
      action: PayloadAction<{
        firstName: string;
        lastName: string;
        email: string;
        registrationDate?: string;
        provider?: 'email' | 'google' | 'facebook';
      }>
    ) => {
      const { firstName, lastName, email, registrationDate, provider = 'email' } = action.payload;

      state.isAuthenticated = true;
      state.user = {
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim().toLowerCase(),
        registrationDate: registrationDate || getFormattedDeviceDate(),
        membershipTier: 'silver',
        provider,
        avatarUrl: `https://api.dicebear.com/7.x/avataaars/svg?seed=${encodeURIComponent(email)}`
      };

      try {
        localStorage.setItem('zap_user_auth', JSON.stringify(state));
      } catch (e) {}
    },

    logoutUser: (state) => {
      state.isAuthenticated = false;
      state.user = null;
      try {
        localStorage.removeItem('zap_user_auth');
      } catch (e) {}
    },

    updateMembershipTier: (state, action: PayloadAction<'silver' | 'gold' | 'platinum'>) => {
      if (state.user) {
        state.user.membershipTier = action.payload;
        try {
          localStorage.setItem('zap_user_auth', JSON.stringify(state));
        } catch (e) {}
      }
    },

    updateUserProfile: (state, action: PayloadAction<Partial<UserProfile>>) => {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
        try {
          localStorage.setItem('zap_user_auth', JSON.stringify(state));
        } catch (e) {}
      }
    }
  }
});

export const { loginUser, signupUser, logoutUser, updateMembershipTier, updateUserProfile } = userSlice.actions;
export default userSlice.reducer;
