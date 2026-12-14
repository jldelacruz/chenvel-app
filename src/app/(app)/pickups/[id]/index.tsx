import { skipToken } from "@reduxjs/toolkit/query";
import { router, useLocalSearchParams } from "expo-router";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { ActivityIndicator, Button } from "react-native-paper";

import { FORWARDERS, type Pickup, type PickupRecord } from "@/api/pickups";
import { BlockButton } from "@/components/BlockButton";
import {
  detailBadgeStyle,
  DetailSection,
  type DetailRow,
} from "@/components/DetailRows";
import { EmptyState } from "@/components/EmptyState";
import { Screen } from "@/components/Screen";
import { StatusBadge } from "@/components/StatusBadge";
import { usePullToRefresh } from "@/hooks/usePullToRefresh";
import { useAppSelector } from "@/store";
import {
  errorMessage,
  selectListedPickup,
  useGetPickupQuery,
} from "@/store/api";
import { formatDate, formatMoney, join } from "@/utils/format";

/** Pickup details, opened from the chevron on a Pickups row (/pickups/123). */
export default function PickupDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const pickupId = Number(id);
  const validId = Number.isInteger(pickupId) && pickupId > 0;

  // GET /pickup/{id}: the full record (memo, forwarder, pasabay boxes...), with places and
  // company / agent as ids only.
  const {
    data: record,
    error,
    isFetching,
    refetch,
  } = useGetPickupQuery(validId ? pickupId : skipToken);
  // The same pickup as shown in the Pickups list: has the names, and shows straight away.
  const listed = useAppSelector((state) =>
    validId ? selectListedPickup(state, pickupId) : undefined,
  );
  const pull = usePullToRefresh(refetch); // Pull down to reload.

  let content: ReactNode;
  if (!validId) {
    content = (
      <EmptyState
        icon="truck-remove-outline"
        message="This pickup link isn’t valid."
      />
    );
  } else if (record || listed) {
    content = <PickupDetails listed={listed} record={record} />;
  } else if (isFetching) {
    content = (
      <View style={styles.message}>
        <ActivityIndicator accessibilityLabel="Loading pickup" />
      </View>
    );
  } else {
    content = (
      <View style={styles.message} accessibilityRole="alert">
        <EmptyState
          icon="alert-circle-outline"
          message={error ? errorMessage(error) : "Pickup not found."}
        />
        <Button mode="outlined" icon="refresh" onPress={refetch}>
          Try again
        </Button>
      </View>
    );
  }

  const name =
    listed?.pickUpFullName ||
    join(" ", record?.pickupFname, record?.pickupLname);

  return (
    <Screen
      title="Pickup Details"
      icon="truck-outline"
      wide // Same width as the Pickups list on web / landscape.
      subtitle={name || (validId ? `Pickup #${pickupId}` : undefined)}
      {...pull}
      footer={
        validId ? (
          <BlockButton
            icon="pencil-outline"
            iconPosition="left"
            onPress={() =>
              router.push({
                pathname: "/pickups/[id]/edit",
                params: { id: String(pickupId) },
              })
            }
          >
            Edit Pickup
          </BlockButton>
        ) : undefined
      }
    >
      {content}
    </Screen>
  );
}

/**
 * The pickup's details in four cards. Uses the list row for names (company, agent, places) and the
 * full record for everything else, whichever has the value.
 */
function PickupDetails({
  listed,
  record,
}: {
  listed?: Pickup;
  record?: PickupRecord;
}) {
  const status = record?.status || listed?.status;
  const forwarderId = record?.forwarder;
  const forwarder =
    listed?.forwarder || FORWARDERS.find((f) => f.value === forwarderId)?.label;
  const emptyBoxes = Number(record?.emptyBoxRegQty) || 0;

  const pickup: DetailRow[] = [
    ["Tracking #", listed?.trackingNo || record?.trackingNo || "-"], // Always shown; "-" when there is none yet.
    [
      "Status",
      status ? <StatusBadge status={status} style={detailBadgeStyle} /> : null,
    ],
    ["Pick-up Date", formatDate(record?.datePickup || listed?.datePickup)],
    [
      "Time",
      join(
        " - ",
        record?.timeFrom || listed?.timeFrom,
        record?.timeTo || listed?.timeTo,
      ),
    ],
    [
      "Private",
      record?.isPrivate == null ? null : record.isPrivate ? "Yes" : "No",
    ],
    ["Forwarder", forwarder],
  ];
  const client: DetailRow[] = [
    [
      "Name",
      listed?.pickUpFullName ||
        join(" ", record?.pickupFname, record?.pickupLname),
    ],
    ["Phone", record?.pickupPhone || listed?.pickupPhone],
    [
      "Address",
      join(
        ", ",
        record?.pickupAddress || listed?.pickupAddress,
        listed?.town,
        listed?.city,
        listed?.prefecture,
      ),
    ],
    ["Postal Code", record?.pickupPostal || listed?.pickupPostal],
  ];
  const boxes: DetailRow[] = [
    ["Regular", record?.pickupBoxRegQty ?? listed?.pickupBoxRegQty ?? 0],
    ["Half", record?.pickupBoxHalfQty ?? listed?.pickupBoxHalfQty ?? 0],
    ["Pasabay Boxes", emptyBoxes || null],
    [
      "Pasabay Payable",
      emptyBoxes
        ? formatMoney(Number(record?.emptyBoxTotalPayable) || 0)
        : null,
    ],
    ["Pasabay Payment", emptyBoxes ? record?.emptyBoxPaymentStatus : null],
  ];
  const other: DetailRow[] = [
    ["Company", listed?.company],
    ["Agent", listed?.agent],
    ["Operator", record?.operator],
    ["Memo", record?.memo],
    ["Japanese Memo", record?.japanese || listed?.japanese],
    ["Created By", listed?.createdBy],
    ["Date Posted", formatDate(listed?.dateposted)], // Last, like Date Created on the other screens.
  ];

  return (
    <>
      <DetailSection title="Pickup" rows={pickup} />
      <DetailSection title="Client" rows={client} />
      <DetailSection title="Boxes" rows={boxes} />
      <DetailSection title="Other" rows={other} />
    </>
  );
}

const styles = StyleSheet.create({
  message: { alignItems: "center", gap: 12, paddingVertical: 12 },
});
