import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface UserProfile {
  uid: string;
  firstName: string;
  lastName: string;
  email: string;
  registrationDate: string;
  membershipTier: 'silver' | 'gold' | 'platinum';
  avatarUrl?: string;
  provider: 'google';
}

export interface UserState {
  isAuthenticated: boolean;
  authReady: boolean;
  user: UserProfile | null;
}

const initialState: UserState = {
  isAuthenticated: false,
  authReady: false,
  user: null
};

export const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {
    setAuthUser: (state, action: PayloadAction<UserProfile | null>) => {
      state.authReady = true;
      if (action.payload) {
        state.isAuthenticated = true;
        state.user = action.payload;
      } else {
        state.isAuthenticated = false;
        state.user = null;
      }
    },

    setAuthReady: (state, action: PayloadAction<boolean>) => {
      state.authReady = action.payload;
    },

    logoutUser: (state) => {
      state.isAuthenticated = false;
      state.user = null;
      state.authReady = true;
    },

    updateMembershipTier: (state, action: PayloadAction<'silver' | 'gold' | 'platinum'>) => {
      if (state.user) {
        state.user.membershipTier = action.payload;
      }
    },

    updateUserProfile: (state, action: PayloadAction<Partial<UserProfile>>) => {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
      }
    }
  }
});

export const {
  setAuthUser,
  setAuthReady,
  logoutUser,
  updateMembershipTier,
  updateUserProfile
} = userSlice.actions;

export default userSlice.reducer;
