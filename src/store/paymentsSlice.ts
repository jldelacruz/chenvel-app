import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

import { logout } from './authSlice';

type PaymentsState = {
  /**
   * Ids of the payments ticked in the Payments table, in the order they were selected.
   * Emptied when Payments or Apply Payment is opened from Home. Kept in memory only.
   */
  selectedPaymentIds: number[];
  /**
   * Available amount (`excess`) of each selected payment, by id. Saved when the row is ticked,
   * because selected rows may be on other pages that are no longer loaded.
   */
  selectedAvailable: Record<number, number>;
};

const initialState: PaymentsState = { selectedPaymentIds: [], selectedAvailable: {} };

/** A payment to select: its id and its available amount. */
type SelectedPayment = { id: number; available: number };

const paymentsSlice = createSlice({
  name: 'payments',
  initialState,
  reducers: {
    /** Adds the payment to the selection (no change if it is already selected). */
    selectPayment(state, { payload }: PayloadAction<SelectedPayment>) {
      if (state.selectedPaymentIds.includes(payload.id)) return;
      state.selectedPaymentIds.push(payload.id);
      state.selectedAvailable[payload.id] = payload.available;
    },
    /** Selects the payment, or unselects it if it was already selected. */
    togglePayment(state, { payload }: PayloadAction<SelectedPayment>) {
      if (state.selectedPaymentIds.includes(payload.id)) {
        state.selectedPaymentIds = state.selectedPaymentIds.filter((id) => id !== payload.id);
        delete state.selectedAvailable[payload.id];
      } else {
        state.selectedPaymentIds.push(payload.id);
        state.selectedAvailable[payload.id] = payload.available;
      }
    },
    clearSelectedPayments() {
      return initialState;
    },
  },
  extraReducers: (builder) => {
    // Never carry one user's selection over to the next.
    builder.addCase(logout.pending, () => initialState);
  },
});

export const { selectPayment, togglePayment, clearSelectedPayments } = paymentsSlice.actions;
export default paymentsSlice.reducer;
