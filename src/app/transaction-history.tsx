import { DetailNavigation } from "@/components/navigation/DetailNavigation";
import { Button } from "@/components/ui/Button";
import { colors } from "@/constants/colors";
import { useScreenSafeAreaEdges } from "@/hooks/useScreenSafeAreaEdges";
import { useAuthStore } from "@/store/auth.store";
import { router, type Href } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useMemo, useState, type ComponentProps } from "react";
import {
    ActivityIndicator,
    Modal,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    View,
    useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type TransactionStatus = "completed" | "pending" | "failed";
type TransactionDirection = "in" | "out";
type FilterKey = "all" | TransactionStatus;
type IconName = ComponentProps<typeof SymbolView>["name"];

export interface TransactionItem {
  id: string;
  code: string;
  title: string;
  description: string;
  amount: number;
  direction: TransactionDirection;
  status: TransactionStatus;
  paymentMethod: string;
  createdAt: string;
}

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "Tất cả" },
  { key: "completed", label: "Thành công" },
  { key: "pending", label: "Đang xử lý" },
  { key: "failed", label: "Thất bại" },
];

const STATUS_META: Record<
  TransactionStatus,
  { label: string; color: string; background: string }
> = {
  completed: {
    label: "Thành công",
    color: colors.success,
    background: colors.success + "14",
  },
  pending: {
    label: "Đang xử lý",
    color: "#B45309",
    background: "#FEF3C7",
  },
  failed: {
    label: "Thất bại",
    color: colors.error,
    background: colors.error + "14",
  },
};

// Dữ liệu mẫu — thay thế bằng API thực tế (ví dụ: transactionService.getMine())
const MOCK_TRANSACTIONS: TransactionItem[] = [
  {
    id: "tx-01",
    code: "UNX-20261205-8841",
    title: "Thanh toán gói quảng cáo nổi bật",
    description: "Chiến dịch tuyển dụng Thực tập sinh Frontend Q4",
    amount: 499000,
    direction: "out",
    status: "completed",
    paymentMethod: "Chuyển khoản ngân hàng (VietQR)",
    createdAt: "05/12/2026 • 14:32",
  },
  {
    id: "tx-02",
    code: "UNX-20261202-7720",
    title: "Nhận thù lao thẩm định hồ sơ",
    description: "Hoàn tất thẩm định 12 hồ sơ năng lực sinh viên",
    amount: 360000,
    direction: "in",
    status: "completed",
    paymentMethod: "Ví thu nhập UniNet",
    createdAt: "02/12/2026 • 09:15",
  },
  {
    id: "tx-03",
    code: "UNX-20261129-6504",
    title: "Yêu cầu rút tiền về ngân hàng",
    description: "Chuyển khoản về tài khoản liên kết",
    amount: 500000,
    direction: "out",
    status: "pending",
    paymentMethod: "Chuyển khoản ngân hàng",
    createdAt: "29/11/2026 • 17:48",
  },
  {
    id: "tx-04",
    code: "UNX-20261120-5192",
    title: "Nâng cấp gói hiển thị hồ sơ",
    description: "Gia hạn gói ưu tiên hiển thị 30 ngày",
    amount: 149000,
    direction: "out",
    status: "failed",
    paymentMethod: "Thẻ nội địa Napas",
    createdAt: "20/11/2026 • 20:10",
  },
];

function formatCurrency(amount: number, direction: TransactionDirection) {
  const formatted = new Intl.NumberFormat("vi-VN").format(amount);
  return `${direction === "in" ? "+" : "-"}${formatted} ₫`;
}

function transactionIcon(direction: TransactionDirection): IconName {
  return direction === "in"
    ? { ios: "arrow.down.left", android: "south_west", web: "south_west" }
    : { ios: "arrow.up.right", android: "north_east", web: "north_east" };
}

export default function TransactionHistoryScreen() {
  const safeAreaEdges = useScreenSafeAreaEdges();
  const { isAuthenticated, isLoading } = useAuthStore();
  const wide = useWindowDimensions().width >= 900;

  const [filter, setFilter] = useState<FilterKey>("all");
  const [refreshing, setRefreshing] = useState(false);
  const [selected, setSelected] = useState<TransactionItem | null>(null);
  const [transactions] = useState<TransactionItem[]>(MOCK_TRANSACTIONS);

  const filteredTransactions = useMemo(() => {
    if (filter === "all") return transactions;
    return transactions.filter((item) => item.status === filter);
  }, [filter, transactions]);

  const summary = useMemo(() => {
    return transactions.reduce(
      (acc, item) => {
        if (item.status === "completed") {
          if (item.direction === "in") acc.totalIn += item.amount;
          else acc.totalOut += item.amount;
        }
        return acc;
      },
      { totalIn: 0, totalOut: 0 },
    );
  }, [transactions]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    // Gọi lại API tải danh sách giao dịch tại đây
    setTimeout(() => setRefreshing(false), 500);
  }, []);

  return (
    <SafeAreaView style={s.safe} edges={safeAreaEdges}>
      <DetailNavigation
        title="Lịch sử giao dịch"
        crumbs={[
          { label: "Cài đặt", href: "/settings" },
          { label: "Lịch sử giao dịch" },
        ]}
        fallback="/settings"
        backLabel="Quay lại cài đặt"
      />

      <ScrollView
        contentContainerStyle={[s.content, !wide && s.mobileContent]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {isLoading ? (
          <View style={s.state}>
            <ActivityIndicator
              accessibilityLabel="Đang tải dữ liệu"
              color={colors.primary}
            />
          </View>
        ) : !isAuthenticated ? (
          <View style={s.panel}>
            <Text style={s.sectionTitle}>Vui lòng đăng nhập</Text>
            <Text style={s.body}>
              Đăng nhập để xem lịch sử giao dịch và hóa đơn của bạn.
            </Text>
            <Button
              style={s.actionButton}
              textStyle={s.actionButtonText}
              title="Đăng nhập"
              onPress={() => router.push("/(auth)/login" as Href)}
            />
          </View>
        ) : (
          <View style={s.main}>
            <View style={s.sectionHeading}>
              <Text role="heading" aria-level={1} style={s.pageTitle}>
                Lịch sử giao dịch
              </Text>
              <Text style={s.body}>
                Theo dõi toàn bộ giao dịch thanh toán, nạp và rút tiền trên
                UniNet.
              </Text>
            </View>

            {/* Thẻ tổng quan */}
            <View style={[s.summaryRow, !wide && s.summaryStack]}>
              <View style={s.summaryCard}>
                <Text style={s.body}>Tổng tiền nhận (thành công)</Text>
                <Text style={[s.summaryValue, { color: colors.success }]}>
                  +{new Intl.NumberFormat("vi-VN").format(summary.totalIn)} ₫
                </Text>
              </View>
              <View style={s.summaryCard}>
                <Text style={s.body}>Tổng chi tiêu (thành công)</Text>
                <Text style={s.summaryValue}>
                  -{new Intl.NumberFormat("vi-VN").format(summary.totalOut)} ₫
                </Text>
              </View>
            </View>

            {/* Bộ lọc trạng thái */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.filterRow}
            >
              {FILTERS.map((item) => {
                const active = filter === item.key;
                return (
                  <Pressable
                    key={item.key}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => setFilter(item.key)}
                    style={({ pressed }) => [
                      s.chip,
                      active && s.chipActive,
                      pressed && s.pressed,
                    ]}
                  >
                    <Text style={[s.chipText, active && s.chipTextActive]}>
                      {item.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>

            {/* Danh sách giao dịch */}
            {filteredTransactions.length === 0 ? (
              <View style={s.emptyCard}>
                <View style={s.emptyIcon}>
                  <SymbolView
                    name={{
                      ios: "doc.text.magnifyingglass",
                      android: "receipt_long",
                      web: "receipt_long",
                    }}
                    size={22}
                    tintColor={colors.primary}
                  />
                </View>
                <Text style={s.emptyTitle}>Chưa có giao dịch nào</Text>
                <Text style={[s.body, { textAlign: "center" }]}>
                  Không tìm thấy giao dịch phù hợp với bộ lọc hiện tại.
                </Text>
              </View>
            ) : (
              <View style={s.group}>
                {filteredTransactions.map((item, index) => {
                  const status = STATUS_META[item.status];
                  const isIncoming = item.direction === "in";
                  return (
                    <Pressable
                      key={item.id}
                      accessibilityRole="button"
                      accessibilityLabel={`${item.title}, ${formatCurrency(item.amount, item.direction)}`}
                      onPress={() => setSelected(item)}
                      style={({ pressed }) => [
                        s.row,
                        index > 0 && s.rowDivider,
                        pressed && s.pressed,
                      ]}
                    >
                      <View
                        style={[
                          s.iconBox,
                          isIncoming ? s.iconIncoming : s.iconOutgoing,
                        ]}
                      >
                        <SymbolView
                          name={transactionIcon(item.direction)}
                          size={18}
                          tintColor={
                            isIncoming ? colors.success : colors.primary
                          }
                        />
                      </View>

                      <View style={s.rowCopy}>
                        <Text numberOfLines={1} style={s.label}>
                          {item.title}
                        </Text>
                        <Text numberOfLines={1} style={s.body}>
                          {item.createdAt} • {item.code}
                        </Text>
                      </View>

                      <View style={s.rowRight}>
                        <Text
                          style={[
                            s.amount,
                            isIncoming && { color: colors.success },
                          ]}
                        >
                          {formatCurrency(item.amount, item.direction)}
                        </Text>
                        <Text
                          style={[
                            s.badge,
                            {
                              color: status.color,
                              backgroundColor: status.background,
                            },
                          ]}
                        >
                          {status.label}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Modal chi tiết giao dịch */}
      <Modal
        visible={selected !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setSelected(null)}
      >
        <View style={s.scrim}>
          <Pressable
            accessible={false}
            style={StyleSheet.absoluteFill}
            onPress={() => setSelected(null)}
          />
          {selected && (
            <View
              role="dialog"
              aria-modal
              accessibilityViewIsModal
              style={s.dialog}
            >
              <View style={s.dialogHeading}>
                <Text
                  role="heading"
                  aria-level={2}
                  style={[s.sectionTitle, { flex: 1 }]}
                >
                  Chi tiết giao dịch
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Đóng"
                  onPress={() => setSelected(null)}
                  style={({ pressed }) => [s.closeBtn, pressed && s.pressed]}
                >
                  <SymbolView
                    name={{ ios: "xmark", android: "close", web: "close" }}
                    size={20}
                    tintColor={colors.textPrimary}
                  />
                </Pressable>
              </View>

              <View style={s.detailAmountBox}>
                <Text style={s.body}>Số tiền giao dịch</Text>
                <Text
                  style={[
                    s.detailAmount,
                    selected.direction === "in" && { color: colors.success },
                  ]}
                >
                  {formatCurrency(selected.amount, selected.direction)}
                </Text>
                <Text
                  style={[
                    s.badge,
                    {
                      alignSelf: "flex-start",
                      color: STATUS_META[selected.status].color,
                      backgroundColor: STATUS_META[selected.status].background,
                    },
                  ]}
                >
                  {STATUS_META[selected.status].label}
                </Text>
              </View>

              <View style={s.detail}>
                <Text style={s.body}>Nội dung</Text>
                <Text style={s.detailValue}>{selected.title}</Text>
                <Text style={s.body}>{selected.description}</Text>
              </View>

              <View style={s.detail}>
                <Text style={s.body}>Mã giao dịch</Text>
                <Text selectable style={s.detailValue}>
                  {selected.code}
                </Text>
              </View>

              <View style={s.detail}>
                <Text style={s.body}>Phương thức</Text>
                <Text style={s.detailValue}>{selected.paymentMethod}</Text>
              </View>

              <View style={s.detail}>
                <Text style={s.body}>Thời gian</Text>
                <Text style={s.detailValue}>{selected.createdAt}</Text>
              </View>

              <Button
                style={s.actionButton}
                textStyle={s.actionButtonText}
                title="Đóng"
                variant="outline"
                onPress={() => setSelected(null)}
              />
            </View>
          )}
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: {
    width: "100%",
    maxWidth: 1000,
    alignSelf: "center",
    paddingHorizontal: 32,
    paddingTop: 32,
    paddingBottom: 48,
  },
  mobileContent: { paddingHorizontal: 20, paddingTop: 24 },
  main: { gap: 20 },
  state: { padding: 24, alignItems: "center" },
  panel: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 24,
    gap: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionHeading: { gap: 5 },
  pageTitle: {
    color: colors.navy,
    fontSize: 22,
    lineHeight: 30,
    fontWeight: "700",
  },
  sectionTitle: {
    color: colors.navy,
    fontSize: 18,
    lineHeight: 26,
    fontWeight: "700",
  },
  body: { color: colors.textSecondary, fontSize: 12, lineHeight: 19 },
  summaryRow: { flexDirection: "row", gap: 14 },
  summaryStack: { flexDirection: "column" },
  summaryCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    gap: 6,
  },
  summaryValue: {
    color: colors.navy,
    fontSize: 18,
    lineHeight: 26,
    fontWeight: "700",
  },
  filterRow: { flexDirection: "row", gap: 8, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  chipText: {
    color: colors.textSecondary,
    fontSize: 12,
    fontWeight: "600",
  },
  chipTextActive: { color: colors.primaryDark },
  group: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    overflow: "hidden",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  iconIncoming: { backgroundColor: colors.success + "14" },
  iconOutgoing: { backgroundColor: colors.primaryLight },
  rowCopy: { flex: 1, minWidth: 0, gap: 4 },
  label: {
    color: colors.textPrimary,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "600",
  },
  rowRight: { alignItems: "flex-end", gap: 4, flexShrink: 0 },
  amount: {
    color: colors.navy,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "700",
  },
  badge: {
    fontSize: 11,
    fontWeight: "600",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: "hidden",
  },
  emptyCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 18,
    padding: 32,
    alignItems: "center",
    gap: 8,
  },
  emptyIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.primaryLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyTitle: {
    color: colors.navy,
    fontSize: 15,
    fontWeight: "600",
  },
  pressed: { backgroundColor: colors.primaryLight },
  actionButton: { minHeight: 44, paddingHorizontal: 14 },
  actionButtonText: { fontSize: 13, lineHeight: 19, fontWeight: "500" },
  scrim: {
    flex: 1,
    backgroundColor: colors.navy + "66",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  dialog: {
    backgroundColor: colors.surface,
    width: "100%",
    maxWidth: 440,
    borderRadius: 22,
    padding: 24,
    gap: 14,
  },
  dialogHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  detailAmountBox: {
    backgroundColor: colors.background,
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  detailAmount: {
    color: colors.navy,
    fontSize: 22,
    lineHeight: 30,
    fontWeight: "700",
  },
  detail: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    paddingBottom: 12,
    gap: 4,
  },
  detailValue: {
    color: colors.textPrimary,
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "500",
  },
});
