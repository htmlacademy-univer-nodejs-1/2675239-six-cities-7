import { configureStore } from '@reduxjs/toolkit';

import { sessionExpired } from './user-process/user-process';
import { createAPI } from '../api';
import { rootReducer } from './root-reducer';
import { fetchOffers, fetchFavoriteOffers, fetchUserStatus } from './action';
import history from '../history';

const api = createAPI();
const store = configureStore({
  reducer: rootReducer,
  middleware: (getDefaultMiddleware) => getDefaultMiddleware({
    thunk: {
      extraArgument: {
        api,
        history
      },
    },
  }),
});

window.addEventListener('session-expired', () => {
  store.dispatch(sessionExpired());
  store.dispatch(fetchOffers());
});

store.dispatch(fetchUserStatus()).then((result) => {
  if (fetchUserStatus.fulfilled.match(result)) {
    store.dispatch(fetchFavoriteOffers());
  }
});
store.dispatch(fetchOffers());

export default store;
