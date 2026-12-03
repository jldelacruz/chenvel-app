import { createSelector, createSlice, type PayloadAction } from '@reduxjs/toolkit';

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

export const { togglePayment, clearSelectedPayments } = paymentsSlice.actions;
export default paymentsSlice.reducer;

// Selectors. Typed against this slice only, so this file doesn't import the store (no cycle).
type State = { payments: PaymentsState };

export const selectSelectedPaymentIds = (state: State) => state.payments.selectedPaymentIds;

/** The selected payments with their available amounts, in the order they were selected. */
export const selectSelectedPayments = createSelector(
  [selectSelectedPaymentIds, (state: State) => state.payments.selectedAvailable],
  (ids, available) => ids.map((id) => ({ id, available: Number(available[id]) || 0 })),
);

/** Sum of the selected payments' available amounts (including ones on other pages). */
export const selectSelectedAvailableTotal = createSelector(
  [selectSelectedPaymentIds, (state: State) => state.payments.selectedAvailable],
  (ids, available) => ids.reduce((sum, id) => sum + (Number(available[id]) || 0), 0),
);
