// src/app/(company)/advertisement/index.tsx
import { Button } from "@/components/ui/Button";
import { ToastHost } from "@/components/ui/ToastHost";
import { colors } from "@/constants/colors";
import {
  AdCampaign,
  AdPackage,
  advertisementService,
  RefundException,
  UpdateCampaignRequest,
} from "@/services/advertisement.service";
import { reportApiFailure } from "@/services/api";
import { toast } from "@/store/toast.store";
import { pickProfileImage } from "@/utils/profile-image-picker";
import { Image } from "expo-image";
import * as Linking from "expo-linking";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

enum CampaignStatus {
  Draft = 0,
  PendingModeration = 1,
  PendingPayment = 2,
  Active = 3,
  Completed = 4,
  Rejected = 5,
  Refunded = 6,
}

const getStatusConfig = (status: number) => {
  switch (status) {
    case CampaignStatus.Draft:
      return {
        label: "Chưa hoàn thiện",
        color: "#475569",
        bg: "#F1F5F9",
        border: "#E2E8F0",
        dot: "#64748B",
      };
    case CampaignStatus.PendingModeration:
      return {
        label: "Chờ duyệt",
        color: "#1D4ED8",
        bg: "#EFF6FF",
        border: "#BFDBFE",
        dot: "#2563EB",
      };
    case CampaignStatus.PendingPayment:
      return {
        label: "Chờ thanh toán",
        color: "#B45309",
        bg: "#FFFBEB",
        border: "#FDE68A",
        dot: "#D97706",
      };
    case CampaignStatus.Active:
      return {
        label: "Đang chạy",
        color: "#047857",
        bg: "#ECFDF5",
        border: "#A7F3D0",
        dot: "#059669",
      };
    case CampaignStatus.Completed:
      return {
        label: "Hoàn thành/Hết hạn",
        color: "#334155",
        bg: "#F1F5F9",
        border: "#CBD5E1",
        dot: "#475569",
      };
    case CampaignStatus.Rejected:
      return {
        label: "Bị từ chối",
        color: "#B91C1C",
        bg: "#FEF2F2",
        border: "#FECACA",
        dot: "#DC2626",
      };
    case CampaignStatus.Refunded:
      return {
        label: "Đã hoàn tiền",
        color: "#6D28D9",
        bg: "#F5F3FF",
        border: "#DDD6FE",
        dot: "#7C3AED",
      };
    default:
      return {
        label: `Trạng thái: ${status}`,
        color: "#334155",
        bg: "#F1F5F9",
        border: "#CBD5E1",
        dot: "#475569",
      };
  }
};

const getCampaignImageUrl = (campaign: Partial<AdCampaign>): string | null =>
  (campaign as any).mediaUrl ||
  (campaign as any).imageUrl ||
  (campaign as any).mediaFiles?.[0]?.url ||
  (campaign as any).media?.[0]?.url ||
  null;

export default function CompanyAdvertisementScreen() {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const isWideScreen = windowWidth >= 680;
  const isWideStatsModal = windowWidth >= 768;

  const params = useLocalSearchParams<{
    orderCode?: string;
    status?: string;
    cancel?: string;
  }>();
  const incomingUrl = Linking.useURL();
  const processedOrderRef = useRef<string | null>(null);

  const [packages, setPackages] = useState<AdPackage[]>([]);
  const [campaigns, setCampaigns] = useState<AdCampaign[]>([]);

  const [refund, setRefund] = useState<RefundException | null>(null);
  const [statsModal, setStatsModal] = useState<{
    visible: boolean;
    campaign: AdCampaign | null;
  }>({
    visible: false,
    campaign: null,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [statusFilter, setStatusFilter] = useState<number | null>(null);
  const [currentCampaignId, setCurrentCampaignId] = useState<string | null>(
    null,
  );

  // modalStep: 0 (Đóng), 1 (Form điền chiến dịch), 2 (Chọn gói)
  const [modalStep, setModalStep] = useState<0 | 1 | 2>(0);

  // State cho Pop-up kết quả thanh toán từ PayOS
  const [paymentPopup, setPaymentPopup] = useState<{
    visible: boolean;
    success: boolean;
    title: string;
    message: string;
  }>({
    visible: false,
    success: false,
    title: "",
    message: "",
  });
  const [syncingPayment, setSyncingPayment] = useState(false);

  const [selectedPackage, setSelectedPackage] = useState<AdPackage | null>(
    null,
  );
  const [agreedTerms, setAgreedTerms] = useState(false);

  const [form, setForm] = useState({
    title: "",
    content: "",
    destinationUrl: "",
  });
  const [selectedFiles, setSelectedFiles] = useState<any[]>([]);
  const [formErrors, setFormErrors] = useState<{
    title?: string;
    content?: string;
    destinationUrl?: string;
  }>({});

  const isValidHttpUrl = (value: string) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  };

  const validateCreateForm = () => {
    const errors: {
      title?: string;
      content?: string;
      destinationUrl?: string;
    } = {};

    const title = form.title.trim();
    const content = form.content.trim();
    const destinationUrl = form.destinationUrl.trim();

    if (!title) {
      errors.title = "Tiêu đề chiến dịch không được để trống.";
    } else if (title.length > 255) {
      errors.title = "Tiêu đề không được vượt quá 255 ký tự.";
    }

    if (!content) {
      errors.content = "Nội dung chi tiết không được để trống.";
    }

    if (!destinationUrl) {
      errors.destinationUrl = "URL đích không được để trống.";
    } else if (!isValidHttpUrl(destinationUrl)) {
      errors.destinationUrl =
        "URL đích phải bắt đầu bằng http:// hoặc https://";
    }

    setFormErrors(errors);

    const firstError = errors.title || errors.content || errors.destinationUrl;
    if (firstError) {
      toast.error(firstError);
      return false;
    }

    return true;
  };
  const [submitting, setSubmitting] = useState(false);
  const [payingCampaignId, setPayingCampaignId] = useState<string | null>(null);

  // --- STATE RIÊNG CHO MODAL SỬA VÀ DUYỆT LẠI ---
  const [editModal, setEditModal] = useState<{
    visible: boolean;
    campaign: AdCampaign | null;
  }>({
    visible: false,
    campaign: null,
  });
  const [editForm, setEditForm] = useState({
    title: "",
    content: "",
    destinationUrl: "",
  });
  const [editFile, setEditFile] = useState<any | null>(null);
  const [existingEditImageUrl, setExistingEditImageUrl] = useState<
    string | null
  >(null);
  const [submittingEdit, setSubmittingEdit] = useState(false);

  // --- STATE RIÊNG CHO MODAL YÊU CẦU HOÀN TIỀN ---
  const [refundModal, setRefundModal] = useState<{
    visible: boolean;
    campaign: AdCampaign | null;
  }>({
    visible: false,
    campaign: null,
  });
  const [refundForm, setRefundForm] = useState({
    reason: "",
    bankName: "",
    accountNumber: "",
    accountHolderName: "",
    requestKey: "",
  });
  const [submittingRefund, setSubmittingRefund] = useState(false);

  const fetchData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const resCampaigns = await advertisementService.getMyCampaigns();
      const campaignList =
        (resCampaigns as any)?.campaigns ||
        (Array.isArray(resCampaigns) ? resCampaigns : []);
      setCampaigns(campaignList);

      const resPackages = await advertisementService.getPackages({
        page: 1,
        pageSize: 20,
      });
      const rawPackages =
        resPackages?.packages ||
        (Array.isArray(resPackages) ? resPackages : []);
      const filteredPackages = rawPackages.filter((pkg: any) => pkg.role === 1);
      setPackages(filteredPackages);
    } catch (cause) {
      console.error("Lỗi tải dữ liệu:", cause);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData]),
  );

  // Bắt kết quả PayOS trả về qua URL (hỗ trợ cả Web query params & Mobile Deep Link)
  useEffect(() => {
    let orderCode = params.orderCode;
    let status = params.status;
    let cancel = params.cancel;

    if (!orderCode && incomingUrl) {
      const parsed = Linking.parse(incomingUrl);
      orderCode = parsed.queryParams?.orderCode as string | undefined;
      status = parsed.queryParams?.status as string | undefined;
      cancel = parsed.queryParams?.cancel as string | undefined;
    }

    if (!orderCode || processedOrderRef.current === orderCode) return;
    processedOrderRef.current = orderCode;

    const handlePayOSReturn = async () => {
      setSyncingPayment(true);
      try {
        // Gọi API sync để Backend kiểm tra với PayOS và chạy AI Review
        await advertisementService.syncPayment(orderCode!);

        const isCancelled =
          cancel === "true" || status?.toUpperCase() === "CANCELLED";
        const isPaid = status?.toUpperCase() === "PAID" && !isCancelled;

        await fetchData(true);

        if (isPaid) {
          setPaymentPopup({
            visible: true,
            success: true,
            title: "Thanh toán thành công!",
            message:
              "Hệ thống đã ghi nhận thanh toán và đang tiến hành duyệt tự động để khởi chạy chiến dịch của bạn.",
          });
        } else {
          setPaymentPopup({
            visible: true,
            success: false,
            title: "Thanh toán chưa hoàn tất",
            message:
              "Giao dịch đã bị hủy hoặc thất bại. Bạn có thể bấm 'Thanh toán ngay' trên thẻ chiến dịch để thử lại.",
          });
        }
      } catch (cause) {
        console.error("Lỗi đồng bộ thanh toán:", cause);
        setPaymentPopup({
          visible: true,
          success: false,
          title: "Không thể xác minh giao dịch",
          message:
            "Đã xảy ra lỗi khi đồng bộ trạng thái thanh toán. Vui lòng kiểm tra lại danh sách chiến dịch.",
        });
      } finally {
        setSyncingPayment(false);
        // Xóa query params trên Web để tránh bật lại pop-up khi F5
        if (Platform.OS === "web" && typeof window !== "undefined") {
          window.history.replaceState({}, "", window.location.pathname);
        } else {
          router.setParams({
            orderCode: undefined,
            status: undefined,
            cancel: undefined,
          });
        }
      }
    };

    void handlePayOSReturn();
  }, [params.orderCode, params.status, params.cancel, incomingUrl, fetchData]);

  const handleCloseModal = () => {
    setModalStep(0);
    setCurrentCampaignId(null);
    setSelectedPackage(null);
    setAgreedTerms(false);
    setForm({ title: "", content: "", destinationUrl: "" });
    setFormErrors({});
    setSelectedFiles([]);
  };

  // --- CÁC HÀM XỬ LÝ CHO MODAL SỬA VÀ DUYỆT LẠI ---
  const handleOpenEditModal = (campaign: UpdateCampaignRequest) => {
    setEditForm({
      title: campaign.title || "",
      content: campaign.content || "",
      destinationUrl: campaign.destinationUrl || "",
    });
    const currentImage = getCampaignImageUrl(campaign as Partial<AdCampaign>);
    setExistingEditImageUrl(currentImage);
    setEditFile(null);
    setEditModal({ visible: true, campaign: campaign as AdCampaign });
  };

  const handleCloseEditModal = () => {
    if (submittingEdit) return;
    setEditModal({ visible: false, campaign: null });
    setEditForm({ title: "", content: "", destinationUrl: "" });
    setEditFile(null);
    setExistingEditImageUrl(null);
  };

  async function attachEditImage() {
    try {
      const asset = await pickProfileImage();
      if (!asset) return;
      setEditFile(asset);
    } catch (cause) {
      toast.error(
        cause instanceof Error
          ? cause.message
          : "Chưa tải được tệp. Vui lòng thử lại.",
      );
    }
  }
  const hasEditChanges = Boolean(
    editModal.campaign &&
    (editForm.title.trim() !== (editModal.campaign.title || "").trim() ||
      editForm.content.trim() !== (editModal.campaign.content || "").trim() ||
      editForm.destinationUrl.trim() !==
        (editModal.campaign.destinationUrl || "").trim() ||
      editFile !== null),
  );
  const handleSubmitEditCampaign = async () => {
    if (!editModal.campaign) return;

    if (!hasEditChanges) {
      toast.error("Bạn chưa thay đổi thông tin nào của chiến dịch.");
      return;
    }

    if (
      !editForm.title.trim() ||
      !editForm.content.trim() ||
      !editForm.destinationUrl.trim()
    ) {
      toast.error("Vui lòng nhập đầy đủ tiêu đề, nội dung và URL đích.");
      return;
    }
    setSubmittingEdit(true);
    try {
      const formData = new FormData();
      formData.append("title", editForm.title.trim());
      formData.append("content", editForm.content.trim());

      if (editForm.destinationUrl.trim()) {
        formData.append("destinationUrl", editForm.destinationUrl.trim());
      }

      if (editFile) {
        const fallbackExt =
          editFile.mimeType === "image/png"
            ? "png"
            : editFile.mimeType === "image/webp"
              ? "webp"
              : "jpg";
        const safeFileName =
          editFile.fileName ||
          editFile.file?.name ||
          `banner_${Date.now()}.${fallbackExt}`;

        if (Platform.OS === "web" && editFile.file) {
          // Truyền tham số thứ 3 (safeFileName) để đảm bảo luôn có đuôi file (.jpg/.png/.webp)
          formData.append("mediaFile", editFile.file, safeFileName);
        } else {
          formData.append("mediaFile", {
            uri: editFile.uri,
            name: safeFileName,
            type: editFile.mimeType || "image/jpeg",
          } as any);
        }
      }

      // Gọi API riêng để cập nhật và gửi duyệt lại chiến dịch
      await advertisementService.updateCampaign(
        editModal.campaign.id,
        formData,
      );

      toast.success("Đã cập nhật và gửi duyệt lại chiến dịch.");
      handleCloseEditModal();
      await fetchData(true);
    } catch (cause) {
      console.error("Lỗi gửi duyệt lại:", cause);
      reportApiFailure(
        cause,
        "Không thể cập nhật chiến dịch. Vui lòng thử lại.",
      );
    } finally {
      setSubmittingEdit(false);
    }
  };
  // Helper tạo UUID tương thích cả Web và React Native (chống bấm gửi 2 lần)
  const generateRequestKey = () => {
    if (typeof globalThis.crypto?.randomUUID === "function") {
      return globalThis.crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  };
  // --- CÁC HÀM XỬ LÝ CHO MODAL YÊU CẦU HOÀN TIỀN ---
  const handleOpenRefundModal = (campaign: AdCampaign) => {
    setRefundForm({
      reason: "",
      bankName: "",
      accountNumber: "",
      accountHolderName: "",
      requestKey: generateRequestKey(),
    });
    setRefundModal({ visible: true, campaign });
  };

  const handleSubmitRefund = async () => {
    if (!refundModal.campaign || submittingRefund) return;

    const reason = refundForm.reason.trim();
    const bankName = refundForm.bankName.trim();
    const accountNumber = refundForm.accountNumber.trim();
    const accountHolderName = refundForm.accountHolderName.trim();

    if (!reason || !bankName || !accountNumber || !accountHolderName) {
      toast.error(
        "Vui lòng nhập đầy đủ lý do hoàn tiền và thông tin tài khoản ngân hàng.",
      );
      return;
    }

    const manualPayingAccount = `${bankName} - ${accountNumber} - ${accountHolderName}`;

    setSubmittingRefund(true);
    try {
      const refundRequest = await advertisementService.requestRefund(
        refundModal.campaign.id,
        {
          reason,
          manualPayingAccount,
          requestKey: refundForm.requestKey,
        },
      );
      setRefund(refundRequest as any);
      toast.success("Đã gửi yêu cầu hoàn tiền thành công.");
      setRefundModal({ visible: false, campaign: null });
      await fetchData(true);
    } catch (cause: any) {
      let cleanMessage = "Không thể gửi yêu cầu hoàn tiền.";

      if (typeof cause?.message === "string") {
        try {
          const parsed = JSON.parse(cause.message);
          cleanMessage = parsed?.message || cause.message;
        } catch {
          cleanMessage = cause.message;
        }
      }

      const rawError =
        cause?.data ??
        cause?.details ??
        cause?.payload ??
        cause?.response?.data;
      if (rawError?.message) {
        cleanMessage = rawError.message;
      }

      console.warn(
        "Lỗi yêu cầu hoàn tiền:",
        rawError?.code || cause?.code,
        cleanMessage,
      );
      toast.error(cleanMessage);
    } finally {
      setSubmittingRefund(false);
    }
  };

  // Chỉ cho phép chọn 1 ảnh
  async function attach() {
    try {
      const asset = await pickProfileImage();
      if (!asset) return;
      setSelectedFiles([asset]);
    } catch (cause) {
      toast.error(
        cause instanceof Error
          ? cause.message
          : "Chưa tải được tệp. Vui lòng thử lại.",
      );
    }
  }

  function removeFile(index: number) {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
  }

  // Bước 1: Tạo bản nháp (Draft) qua FormData với key mediaFile
  const handleNextToStep2 = async () => {
    if (!form.title.trim() || !form.content.trim()) {
      toast.error("Vui lòng nhập đầy đủ tiêu đề và nội dung.");
      return;
    }
    if (!validateCreateForm()) return;
    setSubmitting(true);
    try {
      if (currentCampaignId) {
        setModalStep(2);
      } else {
        const formData = new FormData();
        formData.append("title", form.title.trim());
        formData.append("content", form.content.trim());

        if (form.destinationUrl.trim()) {
          formData.append("destinationUrl", form.destinationUrl.trim());
        }

        // Chỉ đính kèm 1 file duy nhất với key "mediaFile"
        if (selectedFiles.length > 0) {
          const file = selectedFiles[0];
          if (Platform.OS === "web" && file.file) {
            formData.append("mediaFile", file.file);
          } else {
            formData.append("mediaFile", {
              uri: file.uri,
              name:
                file.fileName ||
                file.uri.split("/").pop() ||
                `upload_${Date.now()}.jpg`,
              type: file.mimeType || "image/jpeg",
            } as any);
          }
        }

        const newCampaign = await advertisementService.createCampaign(formData);

        if (newCampaign?.id) {
          setCurrentCampaignId(newCampaign.id);
          setModalStep(2);
          fetchData(true);
        } else {
          toast.error("Không thể tạo chiến dịch nháp.");
        }
      }
    } catch (cause) {
      console.error("Lỗi tạo chiến dịch nháp:", cause);
      reportApiFailure(cause, "Không thể lưu thông tin chiến dịch.");
    } finally {
      setSubmitting(false);
    }
  };

  // Bước 2: Gán gói -> chuyển thẳng sang PendingPayment -> lấy link PayOS
  const handleAssignPackageAndPay = async () => {
    if (!selectedPackage || !agreedTerms || !currentCampaignId) {
      toast.error("Vui lòng chọn gói quảng cáo và đồng ý điều khoản.");
      return;
    }

    setSubmitting(true);
    try {
      const assignedCampaign = await advertisementService.assignPackage(
        currentCampaignId,
        {
          packageId: selectedPackage.id,
        },
      );

      // Luồng mới: Chọn gói xong sẽ chuyển thẳng sang PendingPayment
      const paymentData = await advertisementService.createPayment(
        assignedCampaign.id || currentCampaignId,
      );

      if (paymentData?.checkoutUrl) {
        handleCloseModal();
        await fetchData(true);
        if (Platform.OS === "web" && typeof window !== "undefined") {
          window.location.href = paymentData.checkoutUrl;
        } else {
          await Linking.openURL(paymentData.checkoutUrl);
        }
      } else {
        toast.error(
          "Không tạo được link thanh toán. Vui lòng thanh toán lại trong danh sách chiến dịch.",
        );
        handleCloseModal();
        fetchData(true);
      }
    } catch (cause) {
      console.error("Lỗi:", cause);
      reportApiFailure(cause, "Không thể xử lý yêu cầu. Vui lòng thử lại.");
    } finally {
      setSubmitting(false);
    }
  };

  // Thanh toán lại cho chiến dịch đang ở trạng thái PendingPayment
  const handlePayExistingCampaign = async (campaignId: string) => {
    setPayingCampaignId(campaignId);
    try {
      const paymentData = await advertisementService.createPayment(campaignId);
      if (paymentData?.checkoutUrl) {
        if (Platform.OS === "web" && typeof window !== "undefined") {
          window.location.href = paymentData.checkoutUrl;
        } else {
          await Linking.openURL(paymentData.checkoutUrl);
        }
      } else {
        toast.error("Không nhận được đường dẫn thanh toán.");
      }
    } catch (cause) {
      reportApiFailure(cause, "Khởi tạo thanh toán thất bại.");
    } finally {
      setPayingCampaignId(null);
    }
  };

  const handleCancel = () => {
    handleCloseModal();
  };

  const getRemainingDays = (
    startDateStr?: string | null,
    endDateStr?: string | null,
  ) => {
    if (!startDateStr || !endDateStr) return null;
    const start = new Date(startDateStr);
    const end = new Date(endDateStr);
    const now = new Date();

    if (now < start) {
      const diffTime = Math.abs(end.getTime() - start.getTime());
      return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    }
    if (now > end) return 0;
    const diffTime = Math.abs(end.getTime() - now.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  };

  const getRefundEligibility = (item: AdCampaign) => {
    const status = Number(item.status);
    // Bị từ chối -> được hoàn tiền ngay
    if (status === CampaignStatus.Rejected) {
      return { canRefund: true, unlockTimeText: null };
    }

    // Đang chờ duyệt -> kiểm tra mốc 24 giờ
    if (status === CampaignStatus.PendingModeration) {
      const baseTimeStr =
        (item as any).submittedAt || item.updatedAt || item.createdAt;
      if (!baseTimeStr)
        return {
          canRefund: false,
          unlockTimeText: "sau 24 giờ kể từ lúc gửi duyệt",
        };

      const unlockTime = new Date(
        new Date(baseTimeStr).getTime() + 24 * 60 * 60 * 1000,
      );
      if (new Date() >= unlockTime) {
        return { canRefund: true, unlockTimeText: null };
      }

      const formatted = unlockTime.toLocaleString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
      return { canRefund: false, unlockTimeText: formatted };
    }

    return { canRefund: false, unlockTimeText: null };
  };

  // --- CÁC HÀM XỬ LÝ & TÍNH CHỈ SỐ CHO MODAL THỐNG KÊ ---
  const handleOpenStatsModal = (campaign: AdCampaign) => {
    setStatsModal({ visible: true, campaign });
  };

  const handleCloseStatsModal = () => {
    setStatsModal({ visible: false, campaign: null });
  };

  const formatDurationMs = (ms: number) => {
    const safeMs = Math.max(0, ms);
    const totalMinutes = Math.floor(safeMs / (1000 * 60));

    if (totalMinutes < 60) {
      return totalMinutes <= 0 ? "Dưới 1 phút" : `${totalMinutes} phút`;
    }

    const totalHours = Math.floor(totalMinutes / 60);
    if (totalHours < 24) {
      const minutes = totalMinutes % 60;
      return minutes > 0
        ? `${totalHours} giờ ${minutes} phút`
        : `${totalHours} giờ`;
    }

    const days = Math.floor(totalHours / 24);
    const hours = totalHours % 24;
    return hours > 0 ? `${days} ngày ${hours} giờ` : `${days} ngày`;
  };

  const calculateAdMetrics = (campaign: AdCampaign) => {
    const impressions = Number(campaign.impressionCount ?? 0);
    const clicks = Number(campaign.clickCount ?? 0);
    const cost = Number(campaign.budgetCap ?? 0);

    // CTR (%) = (Lượt click / Lượt xem) * 100
    const ctr = impressions > 0 ? (clicks / impressions) * 100 : null;
    // CPM (₫) = (Chi phí / Lượt xem) * 1000
    const cpm = impressions > 0 ? (cost / impressions) * 1000 : null;
    // CPC (₫) = Chi phí / Lượt click
    const cpc = clicks > 0 ? cost / clicks : null;

    // --- Thời gian chạy thực tế ---
    const isCompleted = Number(campaign.status) === CampaignStatus.Completed;
    const start = campaign.startedAt ? new Date(campaign.startedAt) : null;
    const end = campaign.expiredAt ? new Date(campaign.expiredAt) : null;
    const validStart = start && !Number.isNaN(start.getTime()) ? start : null;
    const validEnd = end && !Number.isNaN(end.getTime()) ? end : null;

    let actualRunText = "—";
    let plannedRunText: string | null = null;
    let progressPercent: number | null = null;
    const dateRangeText = `${
      validStart ? validStart.toLocaleDateString("vi-VN") : "---"
    } - ${validEnd ? validEnd.toLocaleDateString("vi-VN") : "---"}`;

    if (validStart) {
      const nowMs = Date.now();
      const startMs = validStart.getTime();
      const endMs = validEnd ? validEnd.getTime() : null;

      // Với chiến dịch đã Hoàn thành nhưng thiếu expiredAt thì giữ "—" thay vì tính tới hiện tại
      if (isCompleted && endMs === null) {
        actualRunText = "—";
      } else {
        const effectiveEndMs = isCompleted
          ? (endMs as number)
          : endMs !== null
            ? Math.min(nowMs, endMs)
            : nowMs;

        if (effectiveEndMs < startMs) {
          actualRunText = "Chưa bắt đầu";
          progressPercent = 0;
        } else {
          actualRunText = formatDurationMs(effectiveEndMs - startMs);
          if (endMs !== null && endMs > startMs) {
            const totalMs = endMs - startMs;
            plannedRunText = formatDurationMs(totalMs);
            progressPercent = isCompleted
              ? 100
              : Math.min(
                  100,
                  Math.max(0, ((effectiveEndMs - startMs) / totalMs) * 100),
                );
          }
        }
      }
    }

    return {
      impressions,
      clicks,
      cost,
      ctr,
      cpm,
      cpc,
      isCompleted,
      actualRunText,
      plannedRunText,
      progressPercent,
      dateRangeText,
    };
  };

  // Mốc CTR tham khảo (tùy chỉnh theo dữ liệu lịch sử thực tế của nền tảng)
  const CTR_BENCHMARK = {
    lowMax: 1.0, // < 1%: Thấp
    mediumMax: 2.5, // 1% - 2.5%: Trung bình | >= 2.5%: Tốt
    scaleMax: 4.0, // Giới hạn tối đa của thước đo
  };

  const calculateAdChartData = (
    campaign: AdCampaign,
    metrics: ReturnType<typeof calculateAdMetrics>,
    allCampaigns: AdCampaign[],
  ) => {
    const safeImpressions = Math.max(0, metrics.impressions);
    const safeClicks = Math.max(0, Math.min(metrics.clicks, safeImpressions));
    const nonClicks = Math.max(0, safeImpressions - safeClicks);
    const clickShare =
      safeImpressions > 0 ? (safeClicks / safeImpressions) * 100 : 0;
    const nonClickShare = safeImpressions > 0 ? 100 - clickShare : 0;

    // --- Đánh giá CTR trên thước đo ---
    let ctrLevelLabel = "Chưa có dữ liệu";
    let ctrLevelColor = "#6B7280";
    let ctrMarkerPercent: number | null = null;

    if (metrics.ctr !== null) {
      ctrMarkerPercent = Math.min(
        100,
        Math.max(0, (metrics.ctr / CTR_BENCHMARK.scaleMax) * 100),
      );
      if (metrics.ctr < CTR_BENCHMARK.lowMax) {
        ctrLevelLabel = "Thấp";
        ctrLevelColor = "#DC2626";
      } else if (metrics.ctr < CTR_BENCHMARK.mediumMax) {
        ctrLevelLabel = "Trung bình";
        ctrLevelColor = "#D97706";
      } else {
        ctrLevelLabel = "Tốt";
        ctrLevelColor = "#059669";
      }
    }

    // --- Hiệu suất trung bình/ngày (chỉ tính khi đã chạy >= 24 giờ) ---
    const isCompleted = Number(campaign.status) === CampaignStatus.Completed;
    const startMs = campaign.startedAt
      ? new Date(campaign.startedAt).getTime()
      : NaN;
    const endMs = campaign.expiredAt
      ? new Date(campaign.expiredAt).getTime()
      : NaN;

    let elapsedMs = 0;
    if (!Number.isNaN(startMs)) {
      const effectiveEndMs = isCompleted
        ? endMs
        : !Number.isNaN(endMs)
          ? Math.min(Date.now(), endMs)
          : Date.now();
      if (!Number.isNaN(effectiveEndMs) && effectiveEndMs > startMs) {
        elapsedMs = effectiveEndMs - startMs;
      }
    }

    const DAY_MS = 24 * 60 * 60 * 1000;
    const elapsedDays = elapsedMs >= DAY_MS ? elapsedMs / DAY_MS : null;
    const avgDailyImpressions =
      elapsedDays !== null ? metrics.impressions / elapsedDays : null;
    const avgDailyClicks =
      elapsedDays !== null ? metrics.clicks / elapsedDays : null;

    // --- So sánh trung bình gia quyền với các chiến dịch đã/đang chạy khác ---
    const otherCampaigns = allCampaigns.filter((c) => {
      const status = Number(c.status);
      return (
        c.id !== campaign.id &&
        (status === CampaignStatus.Active ||
          status === CampaignStatus.Completed)
      );
    });

    const comparison =
      otherCampaigns.length > 0
        ? (() => {
            const totals = otherCampaigns.reduce(
              (acc, item) => {
                acc.impressions += Number(item.impressionCount ?? 0);
                acc.clicks += Number(item.clickCount ?? 0);
                acc.cost += Number(item.budgetCap ?? 0);
                return acc;
              },
              { impressions: 0, clicks: 0, cost: 0 },
            );
            return {
              count: otherCampaigns.length,
              avgCtr:
                totals.impressions > 0
                  ? (totals.clicks / totals.impressions) * 100
                  : null,
              avgCpm:
                totals.impressions > 0
                  ? (totals.cost / totals.impressions) * 1000
                  : null,
              avgCpc: totals.clicks > 0 ? totals.cost / totals.clicks : null,
            };
          })()
        : null;

    return {
      safeImpressions,
      safeClicks,
      nonClicks,
      clickShare,
      nonClickShare,
      ctrLevelLabel,
      ctrLevelColor,
      ctrMarkerPercent,
      avgDailyImpressions,
      avgDailyClicks,
      comparison,
    };
  };

  // Component nội bộ vẽ từng cặp cột so sánh (Chiến dịch này vs TB khác)
  const formatCompactCurrency = (v: number) => {
    if (v >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}tr`;
    if (v >= 1_000) return `${(v / 1_000).toFixed(1)}k`;
    return `${Math.round(v)}₫`;
  };

  const renderComparisonPair = (
    label: string,
    hint: string,
    currentVal: number | null,
    avgVal: number | null,
    formatFn: (v: number) => string,
    currentColor: string,
    barMaxHeight = 76,
  ) => {
    const maxVal = Math.max(currentVal ?? 0, avgVal ?? 0, 0);
    const getBarHeight = (v: number | null) => {
      if (v === null || v <= 0 || maxVal <= 0) return 0;
      return Math.max(6, Math.round((v / maxVal) * barMaxHeight));
    };

    return (
      <View key={label} style={styles.compareCol}>
        <View style={{ alignItems: "center" }}>
          <Text style={styles.compareMetricTitle}>{label}</Text>
          <Text style={styles.compareMetricHint}>{hint}</Text>
        </View>

        <View style={[styles.compareBarsRow, { height: barMaxHeight + 40 }]}>
          <View style={styles.compareBarSlot}>
            <Text style={styles.compareBarValue} numberOfLines={1}>
              {currentVal !== null ? formatFn(currentVal) : "—"}
            </Text>
            <View
              style={[
                styles.compareBar,
                {
                  height: getBarHeight(currentVal),
                  backgroundColor: currentColor,
                },
              ]}
            />
            <Text style={styles.compareBarLabel}>CD này</Text>
          </View>

          <View style={styles.compareBarSlot}>
            <Text style={styles.compareBarValue} numberOfLines={1}>
              {avgVal !== null ? formatFn(avgVal) : "—"}
            </Text>
            <View
              style={[
                styles.compareBar,
                {
                  height: getBarHeight(avgVal),
                  backgroundColor: "#CBD5E1",
                },
              ]}
            />
            <Text style={styles.compareBarLabel}>Trung bình</Text>
          </View>
        </View>
      </View>
    );
  };

  // --- Đếm nhanh theo trạng thái cho dải tổng quan & chip lọc ---
  const countByStatus = (status: CampaignStatus) =>
    campaigns.filter((c) => Number(c.status) === status).length;

  const activeCount = countByStatus(CampaignStatus.Active);
  const pendingReviewCount = countByStatus(CampaignStatus.PendingModeration);
  const pendingPaymentCount = countByStatus(CampaignStatus.PendingPayment);
  const completedCount = countByStatus(CampaignStatus.Completed);
  const draftCount = countByStatus(CampaignStatus.Draft);
  const rejectedCount = countByStatus(CampaignStatus.Rejected);

  const filterOptions = [
    { label: "Tất cả", value: null as number | null, count: campaigns.length },
    { label: "Đang chạy", value: CampaignStatus.Active, count: activeCount },
    {
      label: "Chờ duyệt",
      value: CampaignStatus.PendingModeration,
      count: pendingReviewCount,
    },
    {
      label: "Chờ thanh toán",
      value: CampaignStatus.PendingPayment,
      count: pendingPaymentCount,
    },
    {
      label: "Hoàn thành",
      value: CampaignStatus.Completed,
      count: completedCount,
    },
    { label: "Nháp", value: CampaignStatus.Draft, count: draftCount },
    { label: "Từ chối", value: CampaignStatus.Rejected, count: rejectedCount },
  ];

  const formatCardDateRange = (
    startDateStr?: string | null,
    endDateStr?: string | null,
  ) => {
    const start = startDateStr ? new Date(startDateStr) : null;
    const end = endDateStr ? new Date(endDateStr) : null;
    const hasValidStart = start && !Number.isNaN(start.getTime());
    const hasValidEnd = end && !Number.isNaN(end.getTime());

    if (hasValidStart && hasValidEnd) {
      return `${start.toLocaleDateString("vi-VN")} – ${end.toLocaleDateString("vi-VN")}`;
    }
    if (hasValidStart) {
      return `Bắt đầu: ${start.toLocaleDateString("vi-VN")}`;
    }
    return "Chưa có lịch chạy";
  };

  const renderCampaignCard = ({ item }: { item: AdCampaign }) => {
    const status = Number(item.status);
    const statusConfig = getStatusConfig(status);
    const remainingDays = getRemainingDays(item.startedAt, item.expiredAt);
    const isDraft = status === CampaignStatus.Draft;
    const isActive = status === CampaignStatus.Active;
    const isCompleted = status === CampaignStatus.Completed;
    const isPendingModeration = status === CampaignStatus.PendingModeration;
    const isPendingPayment = status === CampaignStatus.PendingPayment;
    const isRejected = status === CampaignStatus.Rejected;
    const imageUrl = getCampaignImageUrl(item);
    const budgetValue = Number(item.budgetCap ?? 0);
    const refundEligibility = isPendingModeration
      ? getRefundEligibility(item)
      : null;

    const hasFooter =
      isDraft ||
      isActive ||
      isCompleted ||
      isPendingModeration ||
      isPendingPayment ||
      isRejected;

    const dateRangeLabel = formatCardDateRange(item.startedAt, item.expiredAt);

    return (
      <Pressable
        style={({ pressed }) => [
          styles.campaignCard,
          isDraft && styles.campaignCardDraft,
          isDraft && pressed && { opacity: 0.92 },
        ]}
        disabled={!isDraft}
        onPress={() => {
          setCurrentCampaignId(item.id);
          setForm({
            title: item.title || "",
            content: item.content || "",
            destinationUrl: item.destinationUrl || "",
          });
          setModalStep(2);
        }}
      >
        {/* Phần trên: Thumbnail + Tiêu đề + Badge + Metadata */}
        <View style={styles.cardMainRow}>
          <View style={styles.cardThumbWrapper}>
            {imageUrl ? (
              <Image
                source={{ uri: imageUrl }}
                contentFit="cover"
                style={styles.cardThumbImage}
              />
            ) : (
              <View style={styles.cardThumbPlaceholder}>
                <SymbolView
                  name={{ ios: "photo", android: "image", web: "image" }}
                  size={22}
                  tintColor="#94A3B8"
                />
              </View>
            )}
          </View>

          <View style={styles.cardBody}>
            <View style={styles.headerRow}>
              <Text style={styles.cardTitle} numberOfLines={2}>
                {item.title}
              </Text>
              <View
                style={[
                  styles.statusBadge,
                  {
                    backgroundColor: statusConfig.bg,
                    borderColor: statusConfig.border,
                  },
                ]}
              >
                <View
                  style={[
                    styles.statusDot,
                    { backgroundColor: statusConfig.dot },
                  ]}
                />
                <Text
                  style={[styles.statusText, { color: statusConfig.color }]}
                >
                  {statusConfig.label}
                </Text>
              </View>
            </View>

            <View style={styles.metaRow}>
              <View style={styles.metaChip}>
                <SymbolView
                  name={{
                    ios: "calendar",
                    android: "calendar_today",
                    web: "calendar_today",
                  }}
                  size={13}
                  tintColor="#64748B"
                />
                <Text
                  style={[
                    styles.metaText,
                    !item.startedAt && styles.metaTextMuted,
                  ]}
                >
                  {dateRangeLabel}
                </Text>
              </View>

              {remainingDays !== null && isActive && (
                <View style={styles.remainingPill}>
                  <SymbolView
                    name={{
                      ios: "clock.fill",
                      android: "schedule",
                      web: "schedule",
                    }}
                    size={12}
                    tintColor="#B45309"
                  />
                  <Text style={styles.remainingText}>
                    Còn lại: {remainingDays} ngày
                  </Text>
                </View>
              )}

              {budgetValue > 0 && (
                <View style={styles.budgetPill}>
                  <SymbolView
                    name={{
                      ios: "banknote",
                      android: "payments",
                      web: "payments",
                    }}
                    size={12}
                    tintColor="#0F766E"
                  />
                  <Text style={styles.budgetText}>
                    {budgetValue.toLocaleString("vi-VN")} ₫
                  </Text>
                </View>
              )}
            </View>
          </View>
        </View>

        {/* Hộp thông báo kiểm duyệt / lý do từ chối */}
        {item.rejectionReason && (
          <View
            style={[
              styles.cardNoticeBox,
              isPendingModeration
                ? styles.cardNoticeAmber
                : styles.cardNoticeRed,
            ]}
          >
            <SymbolView
              name={
                isPendingModeration
                  ? {
                      ios: "exclamationmark.triangle.fill",
                      android: "warning",
                      web: "warning",
                    }
                  : {
                      ios: "xmark.circle.fill",
                      android: "cancel",
                      web: "cancel",
                    }
              }
              size={15}
              tintColor={isPendingModeration ? "#B45309" : "#DC2626"}
            />
            <Text
              style={[
                styles.cardNoticeText,
                { color: isPendingModeration ? "#92400E" : "#B91C1C" },
              ]}
            >
              {item.rejectionReason}
            </Text>
          </View>
        )}

        {/* Chân thẻ gọn gàng: Ghi chú trái + Nút thao tác phải */}
        {hasFooter && (
          <View
            style={[styles.cardFooter, isWideScreen && styles.cardFooterWide]}
          >
            {/* Vùng ghi chú bên trái */}
            <View style={styles.cardFooterNoteArea}>
              {isDraft && (
                <Text style={styles.draftHintText}>
                  Nhấn vào thẻ để tiếp tục chọn gói quảng cáo
                </Text>
              )}

              {isPendingModeration &&
                refundEligibility &&
                !refundEligibility.canRefund &&
                refundEligibility.unlockTimeText && (
                  <View style={styles.inlineInfoNote}>
                    <SymbolView
                      name={{
                        ios: "info.circle.fill",
                        android: "info",
                        web: "info",
                      }}
                      size={13}
                      tintColor="#64748B"
                    />
                    <Text style={styles.inlineInfoNoteText}>
                      Đang trong thời gian duyệt thủ công (tối đa 24h). Có thể
                      hoàn tiền sau {refundEligibility.unlockTimeText}.
                    </Text>
                  </View>
                )}

              {isActive && (
                <Text style={styles.footerSubtleLabel}>
                  Chiến dịch đang phân phối trên hệ thống
                </Text>
              )}

              {isCompleted && (
                <Text style={styles.footerSubtleLabel}>
                  Chiến dịch đã kết thúc thời gian chạy
                </Text>
              )}

              {isPendingPayment && (
                <Text style={styles.footerSubtleLabel}>
                  Hoàn tất thanh toán để bắt đầu kiểm duyệt
                </Text>
              )}

              {isRejected && (
                <Text style={styles.footerSubtleLabel}>
                  Chỉnh sửa nội dung để duyệt lại hoặc yêu cầu hoàn tiền
                </Text>
              )}
            </View>

            {/* Vùng nút thao tác bên phải */}
            <View
              style={[
                styles.cardActionsGroup,
                !isWideScreen && styles.cardActionsGroupMobile,
              ]}
            >
              {isDraft && (
                <View style={styles.draftActionBadge}>
                  <Text style={styles.draftActionBadgeText}>Chọn gói</Text>
                  <SymbolView
                    name={{
                      ios: "chevron.right",
                      android: "chevron_right",
                      web: "chevron_right",
                    }}
                    size={14}
                    tintColor="#0284C7"
                  />
                </View>
              )}

              {(isActive || isCompleted) && (
                <Pressable
                  style={({ pressed }) => [
                    styles.statsBtn,
                    !isWideScreen && styles.cardBtnFullWidth,
                    pressed && { opacity: 0.85 },
                  ]}
                  onPress={() => handleOpenStatsModal(item)}
                >
                  <SymbolView
                    name={{
                      ios: "chart.bar.fill",
                      android: "bar_chart",
                      web: "bar_chart",
                    }}
                    size={15}
                    tintColor="#0369A1"
                  />
                  <Text style={styles.statsBtnText}>Xem thống kê</Text>
                </Pressable>
              )}

              {isPendingPayment && (
                <Pressable
                  style={({ pressed }) => [
                    styles.primaryCompactBtn,
                    !isWideScreen && styles.cardBtnFullWidth,
                    payingCampaignId === item.id && { opacity: 0.65 },
                    pressed && { opacity: 0.9 },
                  ]}
                  disabled={payingCampaignId === item.id}
                  onPress={() => handlePayExistingCampaign(item.id)}
                >
                  <SymbolView
                    name={{
                      ios: "creditcard.fill",
                      android: "credit_card",
                      web: "credit_card",
                    }}
                    size={15}
                    tintColor="#FFFFFF"
                  />
                  <Text style={styles.primaryCompactBtnText}>
                    {payingCampaignId === item.id
                      ? "Đang xử lý..."
                      : "Thanh toán ngay"}
                  </Text>
                </Pressable>
              )}

              {isPendingModeration && refundEligibility && (
                <Pressable
                  style={({ pressed }) => [
                    styles.refundBtn,
                    !isWideScreen && styles.cardBtnFullWidth,
                    !refundEligibility.canRefund && styles.refundBtnDisabled,
                    pressed && refundEligibility.canRefund && { opacity: 0.85 },
                  ]}
                  onPress={() => {
                    if (!refundEligibility.canRefund) {
                      toast.error(
                        `Ban quản trị đang duyệt thủ công. Bạn có thể yêu cầu hoàn tiền nếu bị từ chối hoặc sau ${refundEligibility.unlockTimeText}.`,
                      );
                      return;
                    }
                    handleOpenRefundModal(item);
                  }}
                >
                  <SymbolView
                    name={{
                      ios: "arrow.uturn.backward",
                      android: "undo",
                      web: "undo",
                    }}
                    size={14}
                    tintColor={
                      refundEligibility.canRefund ? "#DC2626" : "#94A3B8"
                    }
                  />
                  <Text
                    style={[
                      styles.refundBtnText,
                      !refundEligibility.canRefund &&
                        styles.refundBtnTextDisabled,
                    ]}
                  >
                    Yêu cầu hoàn tiền
                  </Text>
                </Pressable>
              )}

              {isRejected && (
                <>
                  <Pressable
                    style={({ pressed }) => [
                      styles.refundBtn,
                      !isWideScreen && styles.cardBtnFlexMobile,
                      pressed && { opacity: 0.85 },
                    ]}
                    onPress={() => handleOpenRefundModal(item)}
                  >
                    <SymbolView
                      name={{
                        ios: "arrow.uturn.backward",
                        android: "undo",
                        web: "undo",
                      }}
                      size={14}
                      tintColor="#DC2626"
                    />
                    <Text style={styles.refundBtnText}>Yêu cầu hoàn tiền</Text>
                  </Pressable>

                  <Pressable
                    style={({ pressed }) => [
                      styles.primaryCompactBtn,
                      !isWideScreen && styles.cardBtnFlexMobile,
                      pressed && { opacity: 0.9 },
                    ]}
                    onPress={() => handleOpenEditModal(item)}
                  >
                    <SymbolView
                      name={{ ios: "pencil", android: "edit", web: "edit" }}
                      size={14}
                      tintColor="#FFFFFF"
                    />
                    <Text style={styles.primaryCompactBtnText}>
                      Sửa và duyệt lại
                    </Text>
                  </Pressable>
                </>
              )}
            </View>
          </View>
        )}
      </Pressable>
    );
  };

  const filteredCampaigns = campaigns.filter(
    (c) => statusFilter === null || Number(c.status) === statusFilter,
  );

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.contentWrapper}>
        <View style={styles.actionAndFilterWrapper}>
          {/* Header gọn + Nút Tạo chiến dịch mới */}
          <View
            style={[
              styles.pageHeaderRow,
              !isWideScreen && styles.pageHeaderStack,
            ]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.pageTitle}>Quản lý quảng cáo</Text>
              <Text style={styles.pageSubtitle}>
                Theo dõi trạng thái, thanh toán và hiệu suất chiến dịch của bạn
              </Text>
            </View>

            <Pressable
              style={({ pressed }) => [
                styles.createCampaignBtn,
                !isWideScreen && styles.cardBtnFullWidth,
                pressed && { opacity: 0.9 },
              ]}
              onPress={() => setModalStep(1)}
            >
              <SymbolView
                name={{ ios: "plus", android: "add", web: "add" }}
                size={18}
                tintColor="#FFFFFF"
              />
              <Text style={styles.createCampaignBtnText}>
                Tạo chiến dịch mới
              </Text>
            </Pressable>
          </View>

          {/* Dải tổng quan nhanh */}
          {!loading && campaigns.length > 0 && (
            <View style={styles.summaryRow}>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryLabel}>Tổng chiến dịch</Text>
                <Text style={styles.summaryValue}>{campaigns.length}</Text>
              </View>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryLabel}>Đang chạy</Text>
                <Text style={[styles.summaryValue, { color: "#059669" }]}>
                  {activeCount}
                </Text>
              </View>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryLabel}>Chờ xử lý</Text>
                <Text style={[styles.summaryValue, { color: "#2563EB" }]}>
                  {pendingReviewCount + pendingPaymentCount}
                </Text>
              </View>
              <View style={styles.summaryCard}>
                <Text style={styles.summaryLabel}>Hoàn thành</Text>
                <Text style={[styles.summaryValue, { color: "#475569" }]}>
                  {completedCount}
                </Text>
              </View>
            </View>
          )}

          {/* Thanh lọc trạng thái kèm số lượng */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterContainer}
          >
            {filterOptions.map((status) => {
              const isSelected = statusFilter === status.value;
              return (
                <Pressable
                  key={status.value === null ? "all" : status.value}
                  style={[
                    styles.filterChip,
                    isSelected && styles.activeFilterChip,
                  ]}
                  onPress={() => setStatusFilter(status.value)}
                >
                  <Text
                    style={[
                      styles.filterText,
                      isSelected && styles.activeFilterText,
                    ]}
                  >
                    {status.label}
                  </Text>
                  <View
                    style={[
                      styles.filterCountBadge,
                      isSelected && styles.activeFilterCountBadge,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterCountText,
                        isSelected && styles.activeFilterCountText,
                      ]}
                    >
                      {status.count}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {loading || syncingPayment ? (
          <View style={styles.centerContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            {syncingPayment && (
              <Text style={styles.syncingText}>
                Đang đồng bộ kết quả thanh toán...
              </Text>
            )}
          </View>
        ) : (
          <FlatList
            data={filteredCampaigns}
            keyExtractor={(item, index) => item.id || index.toString()}
            renderItem={renderCampaignCard}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => fetchData(true)}
                colors={[colors.primary]}
              />
            }
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <View style={styles.emptyIconCircle}>
                  <SymbolView
                    name={{ ios: "tray", android: "inbox", web: "inbox" }}
                    size={28}
                    tintColor="#94A3B8"
                  />
                </View>
                <Text style={styles.emptyTitle}>
                  {statusFilter === null
                    ? "Chưa có chiến dịch nào"
                    : "Không có chiến dịch phù hợp"}
                </Text>
                <Text style={styles.emptyText}>
                  {statusFilter === null
                    ? "Nhấn 'Tạo chiến dịch mới' để bắt đầu quảng bá thương hiệu của bạn."
                    : "Thử chọn trạng thái khác để xem toàn bộ danh sách chiến dịch."}
                </Text>
              </View>
            }
          />
        )}
      </View>

      {/* --- MODAL TẠO CHIẾN DỊCH & CHỌN GÓI --- */}
      <Modal
        visible={modalStep > 0}
        transparent
        animationType="slide"
        onRequestClose={handleCancel}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            accessible={false}
            style={StyleSheet.absoluteFill}
            onPress={handleCancel}
          />
          {modalStep > 0 && <ToastHost modal />}
          <View
            style={[
              styles.modalContent,
              { maxHeight: Math.round(windowHeight * 0.9) },
              modalStep === 2 && { height: Math.min(620, windowHeight * 0.8) },
            ]}
          >
            {/* Chỉ báo bước 1 -> 2 */}
            <View style={styles.stepperRow}>
              <View style={styles.stepItem}>
                <View
                  style={[
                    styles.stepCircle,
                    modalStep >= 1 && styles.stepCircleActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.stepCircleText,
                      modalStep >= 1 && styles.stepCircleTextActive,
                    ]}
                  >
                    1
                  </Text>
                </View>
                <Text
                  style={[
                    styles.stepLabel,
                    modalStep === 1 && styles.stepLabelActive,
                  ]}
                >
                  Nội dung
                </Text>
              </View>
              <View
                style={[
                  styles.stepLine,
                  modalStep === 2 && styles.stepLineActive,
                ]}
              />
              <View style={styles.stepItem}>
                <View
                  style={[
                    styles.stepCircle,
                    modalStep === 2 && styles.stepCircleActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.stepCircleText,
                      modalStep === 2 && styles.stepCircleTextActive,
                    ]}
                  >
                    2
                  </Text>
                </View>
                <Text
                  style={[
                    styles.stepLabel,
                    modalStep === 2 && styles.stepLabelActive,
                  ]}
                >
                  Chọn gói
                </Text>
              </View>
            </View>

            {modalStep === 1 && (
              <>
                <View style={styles.modalHeader}>
                  <Text style={styles.modalTitle}>Thiết lập chiến dịch</Text>
                  <Text style={styles.modalSubtitle}>
                    Nhập nội dung quảng cáo của bạn
                  </Text>
                </View>

                <ScrollView
                  style={{ flexShrink: 1 }}
                  contentContainerStyle={{ gap: 14, paddingBottom: 4 }}
                  showsVerticalScrollIndicator={false}
                >
                  <View style={styles.formGroup}>
                    <Text style={styles.inputLabel}>
                      Tên chiến dịch <Text style={styles.asterisk}>*</Text>
                    </Text>
                    <TextInput
                      style={[
                        styles.inputField,
                        formErrors.title && { borderColor: colors.error },
                      ]}
                      placeholder="Nhập tên chiến dịch..."
                      placeholderTextColor="#94A3B8"
                      maxLength={255}
                      value={form.title}
                      onChangeText={(txt) => {
                        setForm({ ...form, title: txt });
                        if (formErrors.title)
                          setFormErrors({ ...formErrors, title: undefined });
                      }}
                    />
                    {formErrors.title && (
                      <Text style={styles.fieldErrorText}>
                        {formErrors.title}
                      </Text>
                    )}
                  </View>

                  <View style={styles.formGroup}>
                    <Text style={styles.inputLabel}>
                      Nội dung chi tiết <Text style={styles.asterisk}>*</Text>
                    </Text>
                    <TextInput
                      style={[
                        styles.inputField,
                        styles.inputMultiline,
                        formErrors.content && { borderColor: colors.error },
                      ]}
                      placeholder="Mô tả nội dung bạn muốn truyền tải..."
                      placeholderTextColor="#94A3B8"
                      multiline
                      value={form.content}
                      onChangeText={(txt) => {
                        setForm({ ...form, content: txt });
                        if (formErrors.content)
                          setFormErrors({ ...formErrors, content: undefined });
                      }}
                    />
                    {formErrors.content && (
                      <Text style={styles.fieldErrorText}>
                        {formErrors.content}
                      </Text>
                    )}
                  </View>

                  {/* Hiển thị 1 ảnh đã chọn */}
                  {selectedFiles.length > 0 && (
                    <View style={styles.previewContainer}>
                      <View style={styles.previewGrid}>
                        {selectedFiles.map((file, index) => (
                          <View key={index} style={styles.previewItem}>
                            <Image
                              source={{ uri: file.uri }}
                              contentFit="cover"
                              style={styles.previewImage}
                            />
                            <Pressable
                              style={styles.removeBtn}
                              onPress={() => removeFile(index)}
                              disabled={submitting}
                            >
                              <SymbolView
                                name={{
                                  ios: "xmark",
                                  android: "close",
                                  web: "close",
                                }}
                                size={14}
                                tintColor="#FFFFFF"
                              />
                            </Pressable>
                          </View>
                        ))}
                      </View>
                    </View>
                  )}

                  {/* Nút Thêm/Đổi 1 ảnh */}
                  {selectedFiles.length === 0 ? (
                    <Pressable
                      style={styles.attachMediaBar}
                      onPress={() => void attach()}
                      disabled={submitting}
                    >
                      <SymbolView
                        name={{
                          ios: "photo.badge.plus",
                          android: "add_photo_alternate",
                          web: "add_photo_alternate",
                        }}
                        size={22}
                        tintColor={colors.primary}
                      />
                      <Text style={styles.attachMediaText}>
                        Thêm ảnh banner
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      style={[
                        styles.attachMediaBar,
                        styles.attachMediaBarReplace,
                      ]}
                      onPress={() => void attach()}
                      disabled={submitting}
                    >
                      <SymbolView
                        name={{
                          ios: "arrow.triangle.2.circlepath",
                          android: "sync",
                          web: "sync",
                        }}
                        size={20}
                        tintColor="#475569"
                      />
                      <Text
                        style={[styles.attachMediaText, { color: "#475569" }]}
                      >
                        Đổi ảnh khác
                      </Text>
                    </Pressable>
                  )}

                  <View style={styles.formGroup}>
                    <Text style={styles.inputLabel}>
                      URL đích khi click <Text style={styles.asterisk}>*</Text>
                    </Text>
                    <TextInput
                      style={[
                        styles.inputField,
                        formErrors.destinationUrl && {
                          borderColor: colors.error,
                        },
                      ]}
                      placeholder="https://yourwebsite.com"
                      placeholderTextColor="#94A3B8"
                      autoCapitalize="none"
                      keyboardType="url"
                      value={form.destinationUrl}
                      onChangeText={(txt) => {
                        setForm({ ...form, destinationUrl: txt });
                        if (formErrors.destinationUrl)
                          setFormErrors({
                            ...formErrors,
                            destinationUrl: undefined,
                          });
                      }}
                    />
                    {formErrors.destinationUrl && (
                      <Text style={styles.fieldErrorText}>
                        {formErrors.destinationUrl}
                      </Text>
                    )}
                  </View>
                </ScrollView>

                <View style={styles.modalActions}>
                  <Pressable
                    onPress={handleCancel}
                    style={styles.cancelBtn}
                    disabled={submitting}
                  >
                    <Text style={styles.cancelBtnText}>Hủy</Text>
                  </Pressable>
                  <View style={{ flex: 1 }}>
                    <Button
                      title={submitting ? "Đang tạo nháp..." : "Tiếp tục"}
                      onPress={handleNextToStep2}
                      disabled={
                        submitting || !form.title.trim() || !form.content.trim()
                      }
                    />
                  </View>
                </View>
              </>
            )}

            {modalStep === 2 && (
              <>
                <View style={[styles.modalHeader, { alignItems: "center" }]}>
                  <Text style={styles.modalTitleCenter}>
                    Chọn gói quảng cáo
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    Chọn thời lượng phù hợp với ngân sách của bạn
                  </Text>
                </View>

                <ScrollView
                  style={{ flex: 1 }}
                  showsVerticalScrollIndicator={false}
                >
                  {packages.map((item) => {
                    const isSelected = selectedPackage?.id === item.id;
                    return (
                      <Pressable
                        key={item.id}
                        style={[
                          styles.packageOptionCard,
                          isSelected && styles.packageOptionCardSelected,
                        ]}
                        onPress={() => setSelectedPackage(item)}
                      >
                        <View style={styles.radioWrapper}>
                          <SymbolView
                            name={
                              isSelected
                                ? {
                                    ios: "checkmark.circle.fill",
                                    android: "check_circle",
                                    web: "check_circle",
                                  }
                                : {
                                    ios: "circle",
                                    android: "radio_button_unchecked",
                                    web: "radio_button_unchecked",
                                  }
                            }
                            size={24}
                            tintColor={isSelected ? "#0284C7" : "#CBD5E1"}
                          />
                        </View>
                        <View style={styles.packageOptionContent}>
                          <Text
                            style={[
                              styles.packageOptionTitle,
                              isSelected && { color: "#0369A1" },
                            ]}
                          >
                            {item.name}
                          </Text>
                          <Text style={styles.packageOptionSubtitle}>
                            Thời lượng {item.durationInDays} ngày
                          </Text>
                        </View>
                        <View style={styles.packageOptionPriceContainer}>
                          {item.durationInDays === 30 && (
                            <View style={styles.recommendBadgeBlue}>
                              <Text style={styles.recommendText}>Đề xuất</Text>
                            </View>
                          )}
                          <Text
                            style={[
                              styles.packageOptionPrice,
                              isSelected && { color: "#0369A1" },
                            ]}
                          >
                            {item.price?.toLocaleString("vi-VN")} ₫
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}

                  <Pressable
                    style={styles.termsRow}
                    onPress={() => setAgreedTerms(!agreedTerms)}
                  >
                    <SymbolView
                      name={
                        agreedTerms
                          ? {
                              ios: "checkmark.circle.fill",
                              android: "check_circle",
                              web: "check_circle",
                            }
                          : {
                              ios: "circle",
                              android: "radio_button_unchecked",
                              web: "radio_button_unchecked",
                            }
                      }
                      size={20}
                      tintColor={agreedTerms ? "#059669" : "#94A3B8"}
                    />
                    <Text style={styles.termsText}>
                      Tôi đồng ý với các Điều khoản và Chính sách quảng cáo của
                      hệ thống.
                    </Text>
                  </Pressable>
                </ScrollView>

                <View style={styles.modalActions}>
                  <Pressable
                    onPress={handleCancel}
                    style={styles.cancelBtn}
                    disabled={submitting}
                  >
                    <Text style={styles.cancelBtnText}>Hủy</Text>
                  </Pressable>
                  <View style={{ flex: 1 }}>
                    <Button
                      title={
                        submitting ? "Đang xử lý..." : "Xác nhận & Thanh toán"
                      }
                      onPress={handleAssignPackageAndPay}
                      disabled={submitting || !selectedPackage || !agreedTerms}
                    />
                  </View>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* --- MODAL XEM THỐNG KÊ CHIẾN DỊCH --- */}
      <Modal
        visible={statsModal.visible}
        transparent
        animationType="fade"
        onRequestClose={handleCloseStatsModal}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            accessible={false}
            style={StyleSheet.absoluteFill}
            onPress={handleCloseStatsModal}
          />
          <View
            style={[
              styles.statsModalCard,
              { maxHeight: Math.round(windowHeight * 0.9) },
              isWideStatsModal && styles.statsModalCardWide,
            ]}
          >
            {statsModal.campaign &&
              (() => {
                const metrics = calculateAdMetrics(statsModal.campaign);
                const chartData = calculateAdChartData(
                  statsModal.campaign,
                  metrics,
                  campaigns,
                );
                const lowWidthPct =
                  (CTR_BENCHMARK.lowMax / CTR_BENCHMARK.scaleMax) * 100;
                const medWidthPct =
                  ((CTR_BENCHMARK.mediumMax - CTR_BENCHMARK.lowMax) /
                    CTR_BENCHMARK.scaleMax) *
                  100;
                const compareBarMaxHeight = isWideStatsModal ? 124 : 76;

                // --- Khối tái sử dụng cho cả layout ngang (desktop) và dọc (mobile) ---
                const costBannerEl = (
                  <View style={styles.statsCostBanner}>
                    <Text style={styles.statsCostLabel}>
                      Chi phí gói quảng cáo
                    </Text>
                    <Text style={styles.statsCostValue}>
                      {metrics.cost.toLocaleString("vi-VN")} ₫
                    </Text>
                  </View>
                );

                const runtimeEl = isWideStatsModal ? (
                  <View style={styles.statsRuntimeBarWide}>
                    <View style={styles.statsRuntimeLabelRowWide}>
                      <SymbolView
                        name={{
                          ios: "clock.fill",
                          android: "schedule",
                          web: "schedule",
                        }}
                        size={15}
                        tintColor={metrics.isCompleted ? "#475569" : "#0284C7"}
                      />
                      <Text style={styles.statsRuntimeLabel}>
                        Thời gian chạy:
                      </Text>
                      <Text style={styles.statsRuntimeMetaInline}>
                        {metrics.dateRangeText}
                      </Text>
                    </View>

                    {metrics.progressPercent !== null && (
                      <View style={styles.statsRuntimeTrackInline}>
                        <View
                          style={[
                            styles.statsProgressFill,
                            {
                              width: `${metrics.progressPercent}%`,
                              backgroundColor: metrics.isCompleted
                                ? "#475569"
                                : "#0284C7",
                            },
                          ]}
                        />
                      </View>
                    )}

                    <Text
                      style={[
                        styles.statsRuntimeValue,
                        metrics.isCompleted && { color: "#334155" },
                      ]}
                    >
                      {metrics.actualRunText}
                      {metrics.plannedRunText
                        ? ` / ${metrics.plannedRunText}`
                        : ""}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.statsRuntimeCard}>
                    <View style={styles.statsRuntimeTopRow}>
                      <View style={styles.statsRuntimeLabelRow}>
                        <SymbolView
                          name={{
                            ios: "clock.fill",
                            android: "schedule",
                            web: "schedule",
                          }}
                          size={15}
                          tintColor={
                            metrics.isCompleted ? "#475569" : "#0284C7"
                          }
                        />
                        <Text style={styles.statsRuntimeLabel}>
                          Thời gian chạy thực tế
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.statsRuntimeValue,
                          metrics.isCompleted && { color: "#334155" },
                        ]}
                      >
                        {metrics.actualRunText}
                      </Text>
                    </View>

                    <View style={styles.statsRuntimeMetaRow}>
                      <Text style={styles.statsRuntimeMeta}>
                        {metrics.dateRangeText}
                      </Text>
                      {metrics.plannedRunText && (
                        <Text style={styles.statsRuntimeMeta}>
                          {metrics.isCompleted
                            ? `Tổng: ${metrics.plannedRunText}`
                            : `/ ${metrics.plannedRunText}`}
                        </Text>
                      )}
                    </View>

                    {metrics.progressPercent !== null && (
                      <View style={styles.statsProgressTrack}>
                        <View
                          style={[
                            styles.statsProgressFill,
                            {
                              width: `${metrics.progressPercent}%`,
                              backgroundColor: metrics.isCompleted
                                ? "#475569"
                                : "#0284C7",
                            },
                          ]}
                        />
                      </View>
                    )}
                  </View>
                );

                const funnelCardEl = (
                  <View style={styles.chartCard}>
                    <View style={styles.chartHeaderRow}>
                      <Text style={styles.chartTitle}>Tỷ lệ tương tác</Text>
                      <Text style={styles.chartBadgeText}>
                        {chartData.safeImpressions > 0
                          ? `${chartData.clickShare.toFixed(2)}% nhấp`
                          : "—"}
                      </Text>
                    </View>

                    <View style={styles.funnelGroup}>
                      <View style={styles.funnelLabelRow}>
                        <Text style={styles.funnelLabel}>Lượt xem</Text>
                        <Text style={styles.funnelValue}>
                          {metrics.impressions.toLocaleString("vi-VN")}
                        </Text>
                      </View>
                      <View style={styles.funnelTrack}>
                        <View
                          style={[
                            styles.funnelFill,
                            {
                              width:
                                chartData.safeImpressions > 0 ? "100%" : "0%",
                              backgroundColor: "#0284C7",
                            },
                          ]}
                        />
                      </View>
                    </View>

                    <View style={styles.funnelGroup}>
                      <View style={styles.funnelLabelRow}>
                        <Text style={styles.funnelLabel}>Lượt click</Text>
                        <Text style={styles.funnelValue}>
                          {metrics.clicks.toLocaleString("vi-VN")} (
                          {metrics.ctr !== null
                            ? `${metrics.ctr.toFixed(2)}%`
                            : "0%"}
                          )
                        </Text>
                      </View>
                      <View style={styles.funnelTrack}>
                        <View
                          style={[
                            styles.funnelFill,
                            {
                              width: `${Math.min(100, chartData.clickShare)}%`,
                              minWidth: metrics.clicks > 0 ? 6 : 0,
                              backgroundColor: "#059669",
                            },
                          ]}
                        />
                      </View>
                    </View>

                    <View style={styles.stackedBarWrapper}>
                      <View style={styles.stackedBarTrack}>
                        {chartData.safeImpressions > 0 ? (
                          <>
                            <View
                              style={{
                                width: `${chartData.clickShare}%`,
                                minWidth: chartData.safeClicks > 0 ? 4 : 0,
                                height: "100%",
                                backgroundColor: "#059669",
                              }}
                            />
                            <View
                              style={{
                                flex: 1,
                                height: "100%",
                                backgroundColor: "#CBD5E1",
                              }}
                            />
                          </>
                        ) : (
                          <View
                            style={{
                              flex: 1,
                              height: "100%",
                              backgroundColor: "#E2E8F0",
                            }}
                          />
                        )}
                      </View>

                      <View style={styles.legendRow}>
                        <View style={styles.legendItem}>
                          <View
                            style={[
                              styles.legendDot,
                              { backgroundColor: "#059669" },
                            ]}
                          />
                          <Text style={styles.legendText}>
                            Có click:{" "}
                            {chartData.safeClicks.toLocaleString("vi-VN")} (
                            {chartData.clickShare.toFixed(2)}%)
                          </Text>
                        </View>
                        <View style={styles.legendItem}>
                          <View
                            style={[
                              styles.legendDot,
                              { backgroundColor: "#CBD5E1" },
                            ]}
                          />
                          <Text style={styles.legendText}>
                            Không click:{" "}
                            {chartData.nonClicks.toLocaleString("vi-VN")} (
                            {chartData.nonClickShare.toFixed(2)}%)
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                );

                const gaugeCardEl = (
                  <View style={styles.chartCard}>
                    <View style={styles.chartHeaderRow}>
                      <Text style={styles.chartTitle}>
                        Thước đo tỷ lệ nhấp (CTR)
                      </Text>
                      <View
                        style={[
                          styles.ctrLevelBadge,
                          { backgroundColor: `${chartData.ctrLevelColor}1A` },
                        ]}
                      >
                        <Text
                          style={[
                            styles.ctrLevelBadgeText,
                            { color: chartData.ctrLevelColor },
                          ]}
                        >
                          {chartData.ctrLevelLabel}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.gaugeOuter}>
                      <View style={styles.gaugeTrack}>
                        <View
                          style={{
                            width: `${lowWidthPct}%`,
                            height: "100%",
                            backgroundColor: "#FCA5A5",
                          }}
                        />
                        <View
                          style={{
                            width: `${medWidthPct}%`,
                            height: "100%",
                            backgroundColor: "#FCD34D",
                          }}
                        />
                        <View
                          style={{
                            flex: 1,
                            height: "100%",
                            backgroundColor: "#6EE7B7",
                          }}
                        />
                      </View>

                      {chartData.ctrMarkerPercent !== null && (
                        <View
                          style={[
                            styles.gaugeMarker,
                            {
                              left: `${chartData.ctrMarkerPercent}%`,
                              borderColor: chartData.ctrLevelColor,
                            },
                          ]}
                        />
                      )}
                    </View>

                    <View style={styles.gaugeScaleRow}>
                      <Text style={styles.gaugeScaleText}>0%</Text>
                      <Text style={styles.gaugeScaleText}>
                        {CTR_BENCHMARK.lowMax.toFixed(1)}%
                      </Text>
                      <Text style={styles.gaugeScaleText}>
                        {CTR_BENCHMARK.mediumMax.toFixed(1)}%
                      </Text>
                      <Text style={styles.gaugeScaleText}>
                        {CTR_BENCHMARK.scaleMax.toFixed(0)}%+
                      </Text>
                    </View>
                    <Text style={styles.chartHint}>
                      Mốc tham khảo (Thấp &lt; 1% • TB 1–2.5% • Tốt ≥ 2.5%).
                    </Text>
                  </View>
                );

                const comparisonCardEl = (
                  <View
                    style={[
                      styles.chartCard,
                      isWideStatsModal && styles.statsCompareCardFill,
                    ]}
                  >
                    <View style={styles.chartHeaderRow}>
                      <Text style={styles.chartTitle}>
                        So sánh với trung bình của bạn
                      </Text>
                      {chartData.comparison && (
                        <Text style={styles.chartHint}>
                          vs {chartData.comparison.count} CD khác
                        </Text>
                      )}
                    </View>

                    {chartData.comparison ? (
                      <>
                        <View
                          style={[
                            styles.compareGrid,
                            isWideStatsModal && {
                              flex: 1,
                              alignItems: "stretch",
                            },
                          ]}
                        >
                          {renderComparisonPair(
                            "CTR",
                            "Cao hơn tốt",
                            metrics.ctr,
                            chartData.comparison.avgCtr,
                            (v) => `${v.toFixed(2)}%`,
                            "#059669",
                            compareBarMaxHeight,
                          )}
                          {renderComparisonPair(
                            "CPM",
                            "Thấp hơn tốt",
                            metrics.cpm,
                            chartData.comparison.avgCpm,
                            formatCompactCurrency,
                            "#0284C7",
                            compareBarMaxHeight,
                          )}
                          {renderComparisonPair(
                            "CPC",
                            "Thấp hơn tốt",
                            metrics.cpc,
                            chartData.comparison.avgCpc,
                            formatCompactCurrency,
                            "#7C3AED",
                            compareBarMaxHeight,
                          )}
                        </View>
                        <Text style={styles.chartHint}>
                          Trung bình tính từ các chiến dịch Đang chạy và Hoàn
                          thành khác của bạn.
                        </Text>
                      </>
                    ) : (
                      <Text style={styles.chartEmptyNote}>
                        Cần ít nhất 2 chiến dịch Đang chạy hoặc Hoàn thành để
                        hiển thị biểu đồ so sánh.
                      </Text>
                    )}
                  </View>
                );

                return (
                  <>
                    {/* Header cố định (+ Chi phí gói khi ở màn hình rộng) */}
                    <View style={styles.statsModalHeader}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.modalTitle}>
                          Thống kê hiệu suất
                        </Text>
                        <Text style={styles.modalSubtitle} numberOfLines={1}>
                          {statsModal.campaign.title}
                        </Text>
                      </View>

                      <View style={styles.statsHeaderRight}>
                        {isWideStatsModal && (
                          <View style={styles.statsCostPill}>
                            <Text style={styles.statsCostPillLabel}>
                              Chi phí gói:
                            </Text>
                            <Text style={styles.statsCostPillValue}>
                              {metrics.cost.toLocaleString("vi-VN")} ₫
                            </Text>
                          </View>
                        )}
                        {/* <Pressable
                          onPress={handleCloseStatsModal}
                          style={styles.statsCloseIconBtn}
                        >
                          <SymbolView
                            name={{
                              ios: "xmark",
                              android: "close",
                              web: "close",
                            }}
                            size={18}
                            tintColor="#6B7280"
                          />
                        </Pressable> */}
                      </View>
                    </View>

                    <ScrollView
                      style={styles.statsScrollArea}
                      contentContainerStyle={{ gap: 12, paddingBottom: 2 }}
                      showsVerticalScrollIndicator={false}
                    >
                      {isWideStatsModal ? (
                        <>
                          {/* Hàng 1: 5 KPI nằm ngang */}
                          <View style={styles.statsKpiStrip}>
                            <View style={styles.statsKpiCard}>
                              <Text style={styles.statsKpiLabel}>Lượt xem</Text>
                              <Text
                                style={styles.statsKpiValue}
                                numberOfLines={1}
                              >
                                {metrics.impressions.toLocaleString("vi-VN")}
                              </Text>
                              <Text style={styles.statsKpiSub}>
                                {chartData.avgDailyImpressions !== null
                                  ? `~${Math.round(chartData.avgDailyImpressions).toLocaleString("vi-VN")}/ngày`
                                  : "Chưa đủ 24h"}
                              </Text>
                            </View>

                            <View style={styles.statsKpiCard}>
                              <Text style={styles.statsKpiLabel}>
                                Lượt click
                              </Text>
                              <Text
                                style={styles.statsKpiValue}
                                numberOfLines={1}
                              >
                                {metrics.clicks.toLocaleString("vi-VN")}
                              </Text>
                              <Text style={styles.statsKpiSub}>
                                {chartData.avgDailyClicks !== null
                                  ? `~${chartData.avgDailyClicks.toFixed(1)}/ngày`
                                  : "Chưa đủ 24h"}
                              </Text>
                            </View>

                            <View
                              style={[
                                styles.statsKpiCard,
                                styles.statsKpiAccentEmerald,
                              ]}
                            >
                              <Text style={styles.statsKpiLabel}>
                                Tỷ lệ nhấp
                              </Text>
                              <Text
                                style={[
                                  styles.statsKpiValue,
                                  { color: "#059669" },
                                ]}
                                numberOfLines={1}
                              >
                                {metrics.ctr !== null
                                  ? `${metrics.ctr.toFixed(2)}%`
                                  : "—"}
                              </Text>
                              <Text style={styles.statsKpiSub}>
                                Lượt click / lượt xem
                              </Text>
                            </View>

                            <View
                              style={[
                                styles.statsKpiCard,
                                styles.statsKpiAccentSky,
                              ]}
                            >
                              <Text style={styles.statsKpiLabel}>
                                Chi phí / 1.000 lượt xem
                              </Text>
                              <Text
                                style={[
                                  styles.statsKpiValue,
                                  { color: "#0284C7" },
                                ]}
                                numberOfLines={1}
                                adjustsFontSizeToFit
                              >
                                {metrics.cpm !== null
                                  ? `${Math.round(metrics.cpm).toLocaleString("vi-VN")} ₫`
                                  : "—"}
                              </Text>
                              <Text style={styles.statsKpiSub}>
                                Tính trên chi phí gói
                              </Text>
                            </View>

                            <View
                              style={[
                                styles.statsKpiCard,
                                styles.statsKpiAccentViolet,
                              ]}
                            >
                              <Text style={styles.statsKpiLabel}>
                                Chi phí / lượt click
                              </Text>
                              <Text
                                style={[
                                  styles.statsKpiValue,
                                  { color: "#7C3AED" },
                                ]}
                                numberOfLines={1}
                                adjustsFontSizeToFit
                              >
                                {metrics.cpc !== null
                                  ? `${Math.round(metrics.cpc).toLocaleString("vi-VN")} ₫`
                                  : "—"}
                              </Text>
                              <Text style={styles.statsKpiSub}>
                                Tính trên chi phí gói
                              </Text>
                            </View>
                          </View>

                          {/* Hàng 2: Thời gian chạy 1 dòng ngang */}
                          {runtimeEl}

                          {/* Hàng 3: Biểu đồ thước đo toàn chiều rộng */}
                          <View style={{ gap: 12 }}>
                            {gaugeCardEl}
                            {/* {funnelCardEl} */}
                            {/* {comparisonCardEl} */}
                          </View>
                        </>
                      ) : (
                        <>
                          {costBannerEl}
                          {runtimeEl}

                          <View style={styles.statsGridRow}>
                            <View style={styles.statsMetricTile}>
                              <Text style={styles.statsMetricLabel}>
                                Lượt xem
                              </Text>
                              <Text style={styles.statsMetricValue}>
                                {metrics.impressions.toLocaleString("vi-VN")}
                              </Text>
                              <Text style={styles.statsMetricSub}>
                                {chartData.avgDailyImpressions !== null
                                  ? `~${Math.round(chartData.avgDailyImpressions).toLocaleString("vi-VN")}/ngày`
                                  : "Chưa đủ 24h"}
                              </Text>
                            </View>

                            <View style={styles.statsMetricTile}>
                              <Text style={styles.statsMetricLabel}>
                                Lượt click
                              </Text>
                              <Text style={styles.statsMetricValue}>
                                {metrics.clicks.toLocaleString("vi-VN")}
                              </Text>
                              <Text style={styles.statsMetricSub}>
                                {chartData.avgDailyClicks !== null
                                  ? `~${chartData.avgDailyClicks.toFixed(1)}/ngày`
                                  : "Chưa đủ 24h"}
                              </Text>
                            </View>
                          </View>

                          {funnelCardEl}
                          {gaugeCardEl}

                          <View style={styles.statsCalculatedList}>
                            <View style={styles.statsCalculatedRow}>
                              <View>
                                <Text style={styles.statsCalcName}>
                                  Tỷ lệ nhấp
                                </Text>
                                <Text style={styles.statsCalcDesc}>
                                  Lượt click / lượt xem
                                </Text>
                              </View>
                              <Text
                                style={[
                                  styles.statsCalcValue,
                                  { color: "#059669" },
                                ]}
                              >
                                {metrics.ctr !== null
                                  ? `${metrics.ctr.toFixed(2)}%`
                                  : "—"}
                              </Text>
                            </View>

                            <View style={styles.statsCalcDivider} />

                            <View style={styles.statsCalculatedRow}>
                              <View>
                                <Text style={styles.statsCalcName}>
                                  Chi phí / 1.000 lượt xem
                                </Text>
                                <Text style={styles.statsCalcDesc}>
                                  Tính trên chi phí gói
                                </Text>
                              </View>
                              <Text
                                style={[
                                  styles.statsCalcValue,
                                  { color: "#0284C7" },
                                ]}
                              >
                                {metrics.cpm !== null
                                  ? `${Math.round(metrics.cpm).toLocaleString("vi-VN")} ₫`
                                  : "—"}
                              </Text>
                            </View>

                            <View style={styles.statsCalcDivider} />

                            <View style={styles.statsCalculatedRow}>
                              <View>
                                <Text style={styles.statsCalcName}>
                                  Chi phí / lượt click
                                </Text>
                                <Text style={styles.statsCalcDesc}>
                                  Tính trên chi phí gói
                                </Text>
                              </View>
                              <Text
                                style={[
                                  styles.statsCalcValue,
                                  { color: "#7C3AED" },
                                ]}
                              >
                                {metrics.cpc !== null
                                  ? `${Math.round(metrics.cpc).toLocaleString("vi-VN")} ₫`
                                  : "—"}
                              </Text>
                            </View>
                          </View>

                          {comparisonCardEl}
                        </>
                      )}
                    </ScrollView>

                    <View
                      style={
                        isWideStatsModal
                          ? styles.statsFooterRowWide
                          : { marginTop: 4 }
                      }
                    >
                      <View
                        style={
                          isWideStatsModal
                            ? styles.statsFooterBtnWide
                            : undefined
                        }
                      >
                        <Button title="Đóng" onPress={handleCloseStatsModal} />
                      </View>
                    </View>
                  </>
                );
              })()}
          </View>
        </View>
      </Modal>

      {/* --- MODAL SỬA VÀ DUYỆT LẠI CHIẾN DỊCH --- */}
      <Modal
        visible={editModal.visible}
        transparent
        animationType="slide"
        onRequestClose={handleCloseEditModal}
      >
        <View style={styles.modalOverlay}>
          {editModal.visible && <ToastHost modal />}
          <View
            style={[
              styles.modalContent,
              { maxHeight: Math.round(windowHeight * 0.9) },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Sửa và duyệt lại</Text>
              <Text style={styles.modalSubtitle}>
                Chỉnh sửa thông tin chiến dịch và gửi hệ thống xét duyệt lại
              </Text>
            </View>

            {editModal.campaign?.rejectionReason && (
              <View style={styles.rejectionAlertBox}>
                <Text style={styles.rejectionAlertTitle}>
                  Lý do bị từ chối:
                </Text>
                <Text style={styles.rejectionAlertText}>
                  {editModal.campaign.rejectionReason}
                </Text>
              </View>
            )}

            <ScrollView
              style={{ flexShrink: 1, maxHeight: 420 }}
              contentContainerStyle={{ gap: 14, paddingBottom: 4 }}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>
                  Tên chiến dịch <Text style={styles.asterisk}>*</Text>
                </Text>
                <TextInput
                  style={styles.inputField}
                  placeholder="Nhập tên chiến dịch..."
                  placeholderTextColor="#94A3B8"
                  value={editForm.title}
                  onChangeText={(txt) =>
                    setEditForm({ ...editForm, title: txt })
                  }
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>
                  Nội dung chi tiết <Text style={styles.asterisk}>*</Text>
                </Text>
                <TextInput
                  style={[styles.inputField, styles.inputMultiline]}
                  placeholder="Mô tả nội dung bạn muốn truyền tải..."
                  placeholderTextColor="#94A3B8"
                  multiline
                  value={editForm.content}
                  onChangeText={(txt) =>
                    setEditForm({ ...editForm, content: txt })
                  }
                />
              </View>

              {/* Hiển thị ảnh mới chọn hoặc ảnh hiện tại của chiến dịch */}
              {(editFile || existingEditImageUrl) && (
                <View style={styles.previewContainer}>
                  <View style={styles.previewRowWithCaption}>
                    {editFile ? (
                      <View style={styles.previewItem}>
                        <Image
                          source={{ uri: editFile.uri }}
                          contentFit="cover"
                          style={styles.previewImage}
                        />
                        <Pressable
                          style={styles.removeBtn}
                          onPress={() => setEditFile(null)}
                          disabled={submittingEdit}
                        >
                          <SymbolView
                            name={{
                              ios: "xmark",
                              android: "close",
                              web: "close",
                            }}
                            size={14}
                            tintColor="#FFFFFF"
                          />
                        </Pressable>
                      </View>
                    ) : (
                      existingEditImageUrl && (
                        <View style={styles.previewItem}>
                          <Image
                            source={{ uri: existingEditImageUrl }}
                            contentFit="cover"
                            style={styles.previewImage}
                          />
                        </View>
                      )
                    )}
                    <Text style={styles.previewCaption}>
                      {editFile ? "Ảnh banner mới chọn" : "Ảnh banner hiện tại"}
                    </Text>
                  </View>
                </View>
              )}

              {/* Nút Thêm/Đổi ảnh banner */}
              {!editFile && !existingEditImageUrl ? (
                <Pressable
                  style={styles.attachMediaBar}
                  onPress={() => void attachEditImage()}
                  disabled={submittingEdit}
                >
                  <SymbolView
                    name={{
                      ios: "photo.badge.plus",
                      android: "add_photo_alternate",
                      web: "add_photo_alternate",
                    }}
                    size={22}
                    tintColor={colors.primary}
                  />
                  <Text style={styles.attachMediaText}>Thêm ảnh banner</Text>
                </Pressable>
              ) : (
                <Pressable
                  style={[styles.attachMediaBar, styles.attachMediaBarReplace]}
                  onPress={() => void attachEditImage()}
                  disabled={submittingEdit}
                >
                  <SymbolView
                    name={{
                      ios: "arrow.triangle.2.circlepath",
                      android: "sync",
                      web: "sync",
                    }}
                    size={20}
                    tintColor="#475569"
                  />
                  <Text style={[styles.attachMediaText, { color: "#475569" }]}>
                    Đổi ảnh khác
                  </Text>
                </Pressable>
              )}

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>
                  URL đích khi click (Tùy chọn)
                </Text>
                <TextInput
                  style={styles.inputField}
                  placeholder="https://yourwebsite.com"
                  placeholderTextColor="#94A3B8"
                  value={editForm.destinationUrl}
                  onChangeText={(txt) =>
                    setEditForm({ ...editForm, destinationUrl: txt })
                  }
                />
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <Pressable
                onPress={handleCloseEditModal}
                style={styles.cancelBtn}
                disabled={submittingEdit}
              >
                <Text style={styles.cancelBtnText}>Hủy</Text>
              </Pressable>
              <View style={{ flex: 1 }}>
                <Button
                  title={
                    submittingEdit ? "Đang gửi duyệt..." : "Lưu & Gửi duyệt lại"
                  }
                  onPress={handleSubmitEditCampaign}
                  disabled={
                    submittingEdit ||
                    !editForm.title.trim() ||
                    !editForm.content.trim() ||
                    !editForm.destinationUrl.trim() ||
                    !hasEditChanges
                  }
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* --- MODAL YÊU CẦU HOÀN TIỀN --- */}
      {/* --- MODAL YÊU CẦU HOÀN TIỀN --- */}
      <Modal
        visible={refundModal.visible}
        transparent
        animationType="slide"
        onRequestClose={() =>
          !submittingRefund &&
          setRefundModal({ visible: false, campaign: null })
        }
      >
        <View style={styles.modalOverlay}>
          {refundModal.visible && <ToastHost modal />}
          <View
            style={[
              styles.modalContent,
              { maxHeight: Math.round(windowHeight * 0.9) },
            ]}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Yêu cầu hoàn tiền</Text>
              <Text style={styles.modalSubtitle} numberOfLines={1}>
                Chiến dịch: {refundModal.campaign?.title}
              </Text>
            </View>

            <View style={styles.refundAmountBanner}>
              <Text style={styles.refundAmountLabel}>Số tiền hoàn dự kiến</Text>
              <Text style={styles.refundAmountValue}>
                {(refundModal.campaign?.budgetCap ?? 0).toLocaleString("vi-VN")}{" "}
                ₫
              </Text>
            </View>

            <ScrollView
              style={{ flexShrink: 1 }}
              contentContainerStyle={{ gap: 12, paddingBottom: 4 }}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.refundInfoNote}>
                <SymbolView
                  name={{
                    ios: "info.circle.fill",
                    android: "info",
                    web: "info",
                  }}
                  size={16}
                  tintColor="#0369A1"
                />
                <Text style={styles.refundInfoNoteText}>
                  Vui lòng nhập chính xác thông tin tài khoản nhận hoàn tiền để
                  hệ thống đối soát và chuyển khoản thủ công.
                </Text>
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>
                  Tên ngân hàng <Text style={styles.asterisk}>*</Text>
                </Text>
                <TextInput
                  style={styles.inputField}
                  placeholder="VD: Vietcombank, MB Bank, Techcombank..."
                  placeholderTextColor="#94A3B8"
                  value={refundForm.bankName}
                  onChangeText={(txt) =>
                    setRefundForm({ ...refundForm, bankName: txt })
                  }
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>
                  Số tài khoản <Text style={styles.asterisk}>*</Text>
                </Text>
                <TextInput
                  style={styles.inputField}
                  placeholder="Nhập số tài khoản nhận tiền..."
                  placeholderTextColor="#94A3B8"
                  keyboardType="number-pad"
                  value={refundForm.accountNumber}
                  onChangeText={(txt) =>
                    setRefundForm({ ...refundForm, accountNumber: txt })
                  }
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>
                  Tên chủ tài khoản <Text style={styles.asterisk}>*</Text>
                </Text>
                <TextInput
                  style={styles.inputField}
                  placeholder="VD: NGUYEN VAN A"
                  placeholderTextColor="#94A3B8"
                  autoCapitalize="characters"
                  value={refundForm.accountHolderName}
                  onChangeText={(txt) =>
                    setRefundForm({ ...refundForm, accountHolderName: txt })
                  }
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>
                  Lý do hoàn tiền <Text style={styles.asterisk}>*</Text>
                </Text>
                <TextInput
                  style={[
                    styles.inputField,
                    { height: 88, textAlignVertical: "top" },
                  ]}
                  placeholder="VD: Chiến dịch bị từ chối kiểm duyệt, muốn hủy và nhận lại tiền..."
                  placeholderTextColor="#94A3B8"
                  multiline
                  maxLength={500}
                  value={refundForm.reason}
                  onChangeText={(txt) =>
                    setRefundForm({ ...refundForm, reason: txt })
                  }
                />
              </View>
            </ScrollView>

            <View style={styles.modalActions}>
              <Pressable
                onPress={() =>
                  setRefundModal({ visible: false, campaign: null })
                }
                style={styles.cancelBtn}
                disabled={submittingRefund}
              >
                <Text style={styles.cancelBtnText}>Hủy</Text>
              </Pressable>
              <View style={{ flex: 1 }}>
                <Button
                  title={
                    submittingRefund
                      ? "Đang gửi yêu cầu..."
                      : "Gửi yêu cầu hoàn tiền"
                  }
                  onPress={handleSubmitRefund}
                  disabled={
                    submittingRefund ||
                    !refundForm.reason.trim() ||
                    !refundForm.bankName.trim() ||
                    !refundForm.accountNumber.trim() ||
                    !refundForm.accountHolderName.trim()
                  }
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* --- POP-UP KẾT QUẢ THANH TOÁN PAYOS --- */}
      <Modal
        visible={paymentPopup.visible}
        transparent
        animationType="fade"
        onRequestClose={() =>
          setPaymentPopup((prev) => ({ ...prev, visible: false }))
        }
      >
        <View style={styles.modalOverlay}>
          <Pressable
            accessible={false}
            style={StyleSheet.absoluteFill}
            onPress={() =>
              setPaymentPopup((prev) => ({ ...prev, visible: false }))
            }
          />
          <View style={styles.resultPopupCard}>
            <View
              style={[
                styles.resultIconOuter,
                {
                  backgroundColor: paymentPopup.success ? "#ECFDF5" : "#FEF2F2",
                },
              ]}
            >
              <View
                style={[
                  styles.resultIconCircle,
                  {
                    backgroundColor: paymentPopup.success
                      ? "#D1FAE5"
                      : "#FEE2E2",
                  },
                ]}
              >
                <SymbolView
                  name={
                    paymentPopup.success
                      ? {
                          ios: "checkmark.circle.fill",
                          android: "check_circle",
                          web: "check_circle",
                        }
                      : {
                          ios: "xmark.circle.fill",
                          android: "cancel",
                          web: "cancel",
                        }
                  }
                  size={40}
                  tintColor={paymentPopup.success ? "#059669" : "#DC2626"}
                />
              </View>
            </View>

            <Text style={styles.resultTitle}>{paymentPopup.title}</Text>
            <Text style={styles.resultMessage}>{paymentPopup.message}</Text>

            <View style={{ width: "100%", marginTop: 8 }}>
              <Button
                title="Đóng"
                onPress={() =>
                  setPaymentPopup((prev) => ({ ...prev, visible: false }))
                }
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: "#F8FAFC",
  },
  contentWrapper: {
    flex: 1,
    alignSelf: "center",
    width: "100%",
    maxWidth: 960,
  },
  actionAndFilterWrapper: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 10,
    gap: 14,
  },
  pageHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  pageHeaderStack: {
    flexDirection: "column",
    alignItems: "stretch",
    gap: 12,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#0F172A",
    letterSpacing: -0.3,
  },
  pageSubtitle: {
    fontSize: 13.5,
    color: "#64748B",
    lineHeight: 19,
  },
  createCampaignBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.22,
    shadowRadius: 6,
    elevation: 3,
  },
  createCampaignBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  summaryRow: {
    flexDirection: "row",
    gap: 10,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 2,
  },
  summaryLabel: {
    fontSize: 11.5,
    fontWeight: "500",
    color: "#64748B",
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: "700",
    color: "#0F172A",
  },
  filterContainer: {
    gap: 8,
    paddingRight: 16,
    paddingVertical: 2,
  },
  filterChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingLeft: 13,
    paddingRight: 8,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  activeFilterChip: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#475569",
  },
  activeFilterText: {
    color: "#FFFFFF",
  },
  filterCountBadge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  activeFilterCountBadge: {
    backgroundColor: "rgba(255, 255, 255, 0.22)",
  },
  filterCountText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#475569",
  },
  activeFilterCountText: {
    color: "#FFFFFF",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 6,
    paddingBottom: 28,
    gap: 12,
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  syncingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#64748B",
    fontWeight: "500",
  },
  emptyContainer: {
    marginTop: 40,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderStyle: "dashed",
    paddingVertical: 48,
    paddingHorizontal: 24,
    alignItems: "center",
    gap: 8,
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1E293B",
  },
  emptyText: {
    color: "#64748B",
    fontSize: 13.5,
    textAlign: "center",
    maxWidth: 360,
    lineHeight: 20,
  },
  campaignCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  campaignCardDraft: {
    borderColor: "#7DD3FC",
    borderStyle: "dashed",
    borderWidth: 1.5,
    backgroundColor: "#F8FCFF",
  },
  cardMainRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
  },
  cardThumbWrapper: {
    width: 72,
    height: 56,
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    flexShrink: 0,
  },
  cardThumbImage: {
    width: "100%",
    height: "100%",
  },
  cardThumbPlaceholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  cardBody: {
    flex: 1,
    gap: 8,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  cardTitle: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: "700",
    color: "#0F172A",
    lineHeight: 21,
  },
  statusBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    flexShrink: 0,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
  },
  metaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  metaText: {
    fontSize: 12.5,
    color: "#475569",
    fontWeight: "500",
  },
  metaTextMuted: {
    color: "#94A3B8",
    fontStyle: "italic",
    fontWeight: "400",
  },
  remainingPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  remainingText: {
    fontSize: 11.5,
    color: "#B45309",
    fontWeight: "600",
  },
  budgetPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F0FDFA",
    borderWidth: 1,
    borderColor: "#99F6E4",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  budgetText: {
    fontSize: 11.5,
    color: "#0F766E",
    fontWeight: "600",
  },
  cardNoticeBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
  },
  cardNoticeAmber: {
    backgroundColor: "#FFFBEB",
    borderColor: "#FDE68A",
  },
  cardNoticeRed: {
    backgroundColor: "#FEF2F2",
    borderColor: "#FECACA",
  },
  cardNoticeText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    fontWeight: "500",
  },
  cardFooter: {
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
    gap: 10,
  },
  cardFooterWide: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
  },
  cardFooterNoteArea: {
    flex: 1,
  },
  footerSubtleLabel: {
    fontSize: 12,
    color: "#94A3B8",
    fontWeight: "500",
  },
  draftHintText: {
    fontSize: 12.5,
    color: "#0369A1",
    fontWeight: "500",
  },
  draftActionBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: "#E0F2FE",
  },
  draftActionBadgeText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#0284C7",
  },
  inlineInfoNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  inlineInfoNoteText: {
    flex: 1,
    fontSize: 12,
    color: "#64748B",
    lineHeight: 17,
  },
  cardActionsGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  cardActionsGroupMobile: {
    width: "100%",
  },
  cardBtnFullWidth: {
    width: "100%",
  },
  cardBtnFlexMobile: {
    flex: 1,
  },
  primaryCompactBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 9,
    backgroundColor: colors.primary,
  },
  primaryCompactBtnText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  statsBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 9,
    backgroundColor: "#F0F9FF",
    borderWidth: 1,
    borderColor: "#BAE6FD",
  },
  statsBtnText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "#0369A1",
  },
  refundBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 9,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  refundBtnDisabled: {
    backgroundColor: "#F8FAFC",
    borderColor: "#E2E8F0",
  },
  refundBtnText: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "#DC2626",
  },
  refundBtnTextDisabled: {
    color: "#94A3B8",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "center",
    padding: 16,
  },
  modalContent: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 22,
    gap: 14,
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 10,
  },
  stepperRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  stepItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  stepCircleActive: {
    backgroundColor: colors.primary,
  },
  stepCircleText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#64748B",
  },
  stepCircleTextActive: {
    color: "#FFFFFF",
  },
  stepLabel: {
    fontSize: 13,
    fontWeight: "500",
    color: "#64748B",
  },
  stepLabelActive: {
    color: "#0F172A",
    fontWeight: "700",
  },
  stepLine: {
    width: 36,
    height: 2,
    borderRadius: 1,
    backgroundColor: "#E2E8F0",
  },
  stepLineActive: {
    backgroundColor: colors.primary,
  },
  modalHeader: {
    marginBottom: 2,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: "#0F172A",
  },
  modalSubtitle: {
    fontSize: 13.5,
    color: "#64748B",
    marginTop: 3,
  },
  modalTitleCenter: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },
  formGroup: {
    gap: 6,
  },
  inputLabel: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "#334155",
  },
  asterisk: {
    color: "#EF4444",
  },
  inputField: {
    borderWidth: 1,
    borderColor: "#CBD5E1",
    borderRadius: 10,
    paddingHorizontal: 13,
    paddingVertical: 10,
    backgroundColor: "#FFFFFF",
    fontSize: 14,
    color: "#0F172A",
  },
  inputMultiline: {
    height: 100,
    textAlignVertical: "top",
  },
  fieldErrorText: {
    fontSize: 12,
    color: colors.error,
  },
  previewContainer: {
    backgroundColor: "#F8FAFC",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  previewRowWithCaption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  previewCaption: {
    flex: 1,
    fontSize: 13,
    color: "#475569",
    fontWeight: "500",
  },
  previewGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  previewItem: {
    position: "relative",
    width: 96,
    height: 76,
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: "#E2E8F0",
    borderWidth: 1,
    borderColor: "#CBD5E1",
  },
  previewImage: {
    width: "100%",
    height: "100%",
  },
  removeBtn: {
    position: "absolute",
    top: 5,
    right: 5,
    backgroundColor: "rgba(15, 23, 42, 0.68)",
    borderRadius: 12,
    width: 22,
    height: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  attachMediaBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    backgroundColor: "#F0F9FF",
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#BAE6FD",
    borderStyle: "dashed",
  },
  attachMediaBarReplace: {
    backgroundColor: "#F8FAFC",
    borderColor: "#CBD5E1",
    borderStyle: "solid",
  },
  attachMediaText: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.primary,
  },
  modalActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  cancelBtn: {
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#475569",
  },
  packageOptionCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    padding: 15,
    marginBottom: 10,
  },
  packageOptionCardSelected: {
    borderColor: "#0284C7",
    backgroundColor: "#F0F9FF",
  },
  radioWrapper: {
    width: 30,
    alignItems: "flex-start",
    justifyContent: "center",
    marginRight: 8,
  },
  packageOptionContent: {
    flex: 1,
    justifyContent: "center",
  },
  packageOptionTitle: {
    fontSize: 15.5,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 3,
  },
  packageOptionSubtitle: {
    fontSize: 12.5,
    color: "#64748B",
  },
  packageOptionPriceContainer: {
    alignItems: "flex-end",
    justifyContent: "center",
  },
  packageOptionPrice: {
    fontSize: 15.5,
    fontWeight: "700",
    color: "#0F172A",
  },
  recommendBadgeBlue: {
    backgroundColor: "#0284C7",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
    marginBottom: 4,
  },
  recommendText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "700",
  },
  termsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 8,
    paddingHorizontal: 4,
    gap: 10,
  },
  termsText: {
    flex: 1,
    fontSize: 13,
    color: "#475569",
    lineHeight: 19,
  },
  refundAmountBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  refundAmountLabel: {
    fontSize: 13,
    fontWeight: "500",
    color: "#065F46",
  },
  refundAmountValue: {
    fontSize: 16,
    fontWeight: "700",
    color: "#059669",
  },
  refundInfoNote: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    backgroundColor: "#F0F9FF",
    borderWidth: 1,
    borderColor: "#BAE6FD",
    borderRadius: 10,
    padding: 12,
  },
  refundInfoNoteText: {
    flex: 1,
    fontSize: 13,
    color: "#0C4A6E",
    lineHeight: 19,
  },
  resultPopupCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 26,
    alignItems: "center",
    gap: 12,
    width: "100%",
    maxWidth: 400,
    alignSelf: "center",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 10,
  },
  resultIconOuter: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  resultIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
  },
  resultTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
    textAlign: "center",
  },
  resultMessage: {
    fontSize: 13.5,
    color: "#64748B",
    textAlign: "center",
    lineHeight: 20,
  },
  rejectionAlertBox: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 10,
    padding: 12,
    gap: 4,
  },
  rejectionAlertTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#991B1B",
  },
  rejectionAlertText: {
    fontSize: 13,
    color: "#DC2626",
    lineHeight: 18,
  },
  statsModalCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 20,
    gap: 14,
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 10,
  },
  statsModalHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F1F5F9",
  },
  statsCloseIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "#F1F5F9",
    alignItems: "center",
    justifyContent: "center",
  },
  statsCostBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  statsCostLabel: {
    fontSize: 13,
    fontWeight: "500",
    color: "#065F46",
  },
  statsCostValue: {
    fontSize: 15,
    fontWeight: "700",
    color: "#059669",
  },
  statsGridRow: {
    flexDirection: "row",
    gap: 10,
  },
  statsMetricTile: {
    flex: 1,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    padding: 14,
    alignItems: "center",
    gap: 4,
  },
  statsMetricLabel: {
    fontSize: 12,
    fontWeight: "500",
    color: "#64748B",
  },
  statsMetricValue: {
    fontSize: 20,
    fontWeight: "700",
    color: "#0F172A",
  },
  statsCalculatedList: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  statsCalculatedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
  },
  statsCalcDivider: {
    height: 1,
    backgroundColor: "#F1F5F9",
  },
  statsCalcName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
  },
  statsCalcDesc: {
    fontSize: 12,
    color: "#64748B",
    marginTop: 2,
  },
  statsCalcValue: {
    fontSize: 15.5,
    fontWeight: "700",
  },
  statsRuntimeCard: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  statsRuntimeTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  statsRuntimeLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
  },
  statsRuntimeLabelRowWide: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statsRuntimeLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
  },
  statsRuntimeValue: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#0284C7",
  },
  statsRuntimeMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  statsRuntimeMeta: {
    fontSize: 12,
    color: "#64748B",
  },
  statsProgressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: "#E2E8F0",
    overflow: "hidden",
  },
  statsProgressFill: {
    height: "100%",
    borderRadius: 3,
  },
  statsScrollArea: {
    flexShrink: 1,
  },
  statsMetricSub: {
    fontSize: 11,
    color: "#64748B",
    marginTop: 2,
  },
  chartCard: {
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    padding: 14,
    gap: 10,
  },
  chartHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  chartTitle: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#1E293B",
  },
  chartBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#059669",
  },
  chartHint: {
    fontSize: 11.5,
    color: "#64748B",
    lineHeight: 16,
  },
  chartEmptyNote: {
    fontSize: 12,
    color: "#64748B",
    fontStyle: "italic",
    lineHeight: 17,
  },
  funnelGroup: {
    gap: 4,
  },
  funnelLabelRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  funnelLabel: {
    fontSize: 12,
    color: "#475569",
    fontWeight: "500",
  },
  funnelValue: {
    fontSize: 12,
    color: "#0F172A",
    fontWeight: "600",
  },
  funnelTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: "#E2E8F0",
    overflow: "hidden",
  },
  funnelFill: {
    height: "100%",
    borderRadius: 5,
  },
  stackedBarWrapper: {
    marginTop: 2,
    gap: 8,
  },
  stackedBarTrack: {
    flexDirection: "row",
    height: 12,
    borderRadius: 6,
    overflow: "hidden",
    backgroundColor: "#E2E8F0",
  },
  legendRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11.5,
    color: "#475569",
  },
  ctrLevelBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  ctrLevelBadgeText: {
    fontSize: 11.5,
    fontWeight: "700",
  },
  gaugeOuter: {
    position: "relative",
    height: 20,
    justifyContent: "center",
    marginHorizontal: 6,
  },
  gaugeTrack: {
    flexDirection: "row",
    height: 10,
    borderRadius: 5,
    overflow: "hidden",
  },
  gaugeMarker: {
    position: "absolute",
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
    borderWidth: 3,
    marginLeft: -8,
    top: 2,
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.22,
    shadowRadius: 3,
    elevation: 3,
  },
  gaugeScaleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: -4,
  },
  gaugeScaleText: {
    fontSize: 10.5,
    color: "#64748B",
    fontWeight: "500",
  },
  compareGrid: {
    flexDirection: "row",
    gap: 8,
  },
  compareCol: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 10,
    padding: 8,
    alignItems: "center",
    justifyContent: "space-between",
  },
  compareMetricTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#0F172A",
  },
  compareMetricHint: {
    fontSize: 10,
    color: "#64748B",
    marginBottom: 8,
  },
  compareBarsRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "center",
    gap: 8,
    height: 114,
  },
  compareBarSlot: {
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 4,
    minWidth: 34,
  },
  compareBarValue: {
    fontSize: 9.5,
    fontWeight: "600",
    color: "#334155",
  },
  compareBar: {
    width: 20,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
  },
  compareBarLabel: {
    fontSize: 9.5,
    color: "#64748B",
  },
  statsModalCardWide: {
    maxWidth: 940,
    padding: 22,
    gap: 14,
  },
  statsHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  statsCostPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  statsCostPillLabel: {
    fontSize: 12.5,
    fontWeight: "500",
    color: "#065F46",
  },
  statsCostPillValue: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#059669",
  },
  statsKpiStrip: {
    flexDirection: "row",
    gap: 10,
  },
  statsKpiCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 12,
    gap: 3,
  },
  statsKpiAccentEmerald: {
    borderTopWidth: 3,
    borderTopColor: "#10B981",
  },
  statsKpiAccentSky: {
    borderTopWidth: 3,
    borderTopColor: "#0EA5E9",
  },
  statsKpiAccentViolet: {
    borderTopWidth: 3,
    borderTopColor: "#8B5CF6",
  },
  statsKpiLabel: {
    fontSize: 11.5,
    fontWeight: "600",
    color: "#64748B",
  },
  statsKpiValue: {
    fontSize: 18,
    fontWeight: "700",
    color: "#0F172A",
  },
  statsKpiSub: {
    fontSize: 11,
    color: "#64748B",
  },
  statsRuntimeBarWide: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#F8FAFC",
    borderWidth: 1,
    borderColor: "#E2E8F0",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  statsRuntimeMetaInline: {
    fontSize: 12,
    color: "#64748B",
  },
  statsRuntimeTrackInline: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#E2E8F0",
    overflow: "hidden",
  },
  statsChartsGridWide: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 12,
  },
  statsChartsLeftCol: {
    flex: 1,
    gap: 12,
  },
  statsChartsRightCol: {
    flex: 1,
  },
  statsCompareCardFill: {
    flex: 1,
    justifyContent: "space-between",
  },
  statsFooterRowWide: {
    flexDirection: "row",
    justifyContent: "flex-end",
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  statsFooterBtnWide: {
    minWidth: 120,
  },
});
