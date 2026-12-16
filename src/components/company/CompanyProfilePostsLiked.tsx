import { CommentModal } from "@/components/community/CommentModal";
import { CommunityMediaLightbox } from "@/components/community/CommunityMediaLightbox";
import { CommunityPostCard } from "@/components/community/CommunityPostCard";
import { UpdatePostModal } from "@/components/community/UpdatePostModal";
import {
    ActionButton,
    Card,
    CompanyIcon,
    SectionTitle,
    companyColors as c,
} from "@/components/company/company-ui";
import { reportApiFailure } from "@/services/api";
import {
    communityService,
    type PostResponse,
} from "@/services/community.service";
import { useAuthStore } from "@/store/auth.store";
import { shareCommunityPost } from "@/utils/share-community-post";
import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Modal,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    View,
    useWindowDimensions,
} from "react-native";

type Props = {
  readOnly?: boolean;
  profileId?: string;
};

type SubTab = "saved" | "liked";

const PAGE_SIZE = 10;

const REPORT_REASONS = [
  "Nội dung spam, không mong muốn",
  "Ngôn từ gây thù ghét, đả kích",
  "Thông tin sai sự thật",
  "Quấy rối hoặc bắt nạt",
  "Vi phạm bản quyền, pháp luật",
  "Khác",
];

export function CompanyProfilePostsLiked({ readOnly = false }: Props) {
  const { account } = useAuthStore();
  const mobile = useWindowDimensions().width < 700;

  const [subTab, setSubTab] = useState<SubTab>("saved");
  const [posts, setPosts] = useState<PostResponse[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  // State mở menu, chi tiết bài viết, lightbox ảnh, sửa/xóa/báo cáo
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [editingPost, setEditingPost] = useState<PostResponse | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [reportPostId, setReportPostId] = useState<string | null>(null);
  const [selectedReason, setSelectedReason] = useState<string>("");
  const [media, setMedia] = useState<{ urls: string[]; index: number } | null>(
    null,
  );
  const [actionBusy, setActionBusy] = useState(false);

  const pendingActions = useRef<Set<string>>(new Set());
  const abortRef = useRef<AbortController | null>(null);

  const fetchPostsPage = useCallback(
    async (targetTab: SubTab, targetPage: number, replace: boolean) => {
      if (readOnly) {
        setPosts([]);
        setHasMore(false);
        setLoading(false);
        setLoadingMore(false);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      if (replace) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }
      setError("");

      try {
        const items =
          targetTab === "saved"
            ? await communityService.getSavedPosts(
                targetPage,
                PAGE_SIZE,
                controller.signal,
              )
            : await communityService.getLikedPosts(
                targetPage,
                PAGE_SIZE,
                controller.signal,
              );

        if (controller.signal.aborted) return;

        const safeItems = (Array.isArray(items) ? items : []).map((item) => ({
          ...item,
          description: item.description ?? "",
        }));

        setPage(targetPage);
        setHasMore(safeItems.length === PAGE_SIZE);
        setPosts((current) => {
          if (replace) return safeItems;
          const existingIds = new Set(current.map((item) => item.id));
          return [
            ...current,
            ...safeItems.filter((item) => !existingIds.has(item.id)),
          ];
        });
      } catch (cause) {
        if (!controller.signal.aborted) {
          setError(
            cause instanceof Error
              ? cause.message
              : targetTab === "saved"
                ? "Không tải được danh sách bài viết đã lưu."
                : "Không tải được danh sách bài viết đã thích.",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [readOnly],
  );

  useFocusEffect(
    useCallback(() => {
      void fetchPostsPage(subTab, 1, true);
      return () => abortRef.current?.abort();
    }, [subTab, fetchPostsPage]),
  );

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const handleSelectSubTab = (nextTab: SubTab) => {
    if (nextTab === subTab) return;
    setOpenMenuId(null);
    setDetailId(null);
    setError("");
    setPosts([]);
    setPage(1);
    setHasMore(false);
    setSubTab(nextTab);
  };

  const handleLoadMore = () => {
    if (loading || loadingMore || !hasMore) return;
    void fetchPostsPage(subTab, page + 1, false);
  };

  const handleRefresh = () => {
    setOpenMenuId(null);
    void fetchPostsPage(subTab, 1, true);
  };

  const handleToggleLike = async (id: string) => {
    const lockKey = `react:${id}`;
    if (pendingActions.current.has(lockKey)) return;
    pendingActions.current.add(lockKey);

    const currentPost = posts.find((item) => item.id === id);
    if (!currentPost) {
      pendingActions.current.delete(lockKey);
      return;
    }

    const snapshot = {
      isFavorited: currentPost.isFavorited,
      favoriteCount: currentPost.favoriteCount,
    };

    setPosts((current) =>
      current.map((item) => {
        if (item.id !== id) return item;
        const nextLiked = !item.isFavorited;
        return {
          ...item,
          isFavorited: nextLiked,
          favoriteCount: Math.max(0, item.favoriteCount + (nextLiked ? 1 : -1)),
        };
      }),
    );

    try {
      await communityService.toggleReact(id);
    } catch (cause) {
      setPosts((current) =>
        current.map((item) =>
          item.id === id
            ? {
                ...item,
                isFavorited: snapshot.isFavorited,
                favoriteCount: snapshot.favoriteCount,
              }
            : item,
        ),
      );
      reportApiFailure(cause, "Không thể cập nhật lượt thích.");
    } finally {
      pendingActions.current.delete(lockKey);
    }
  };

  const handleToggleSave = async (id: string) => {
    const lockKey = `bookmark:${id}`;
    if (pendingActions.current.has(lockKey)) return;
    pendingActions.current.add(lockKey);

    let prevSaved: boolean | null = null;
    setPosts((current) =>
      current.map((item) => {
        if (item.id !== id) return item;
        prevSaved = item.isSaved;
        return { ...item, isSaved: !item.isSaved };
      }),
    );

    try {
      await communityService.toggleBookmark(id);
    } catch (cause) {
      if (prevSaved !== null) {
        const saved = prevSaved;
        setPosts((current) =>
          current.map((item) =>
            item.id === id ? { ...item, isSaved: saved } : item,
          ),
        );
      }
      reportApiFailure(cause, "Không thể cập nhật trạng thái lưu bài viết.");
    } finally {
      pendingActions.current.delete(lockKey);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteId || actionBusy) return;
    setActionBusy(true);
    try {
      await communityService.deletePost(deleteId);
      setPosts((current) => current.filter((post) => post.id !== deleteId));
      setDetailId((current) => (current === deleteId ? null : current));
      setDeleteId(null);
    } catch (cause) {
      reportApiFailure(cause, "Không thể xóa bài viết.");
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmReport = async () => {
    if (!reportPostId || !selectedReason || actionBusy) return;
    setActionBusy(true);
    try {
      await communityService.reportPost(reportPostId, {
        reason: selectedReason,
      });
      setReportPostId(null);
      setSelectedReason("");
    } catch (cause) {
      reportApiFailure(cause, "Không thể gửi báo cáo bài viết.");
    } finally {
      setActionBusy(false);
    }
  };

  const isSavedTab = subTab === "saved";

  return (
    <View style={s.container}>
      <Card style={mobile ? s.mobileCard : undefined}>
        <View style={s.headerRow}>
          <View style={s.headerTextWrap}>
            <SectionTitle
              title={isSavedTab ? "Bài viết đã lưu" : "Bài viết đã thích"}
            />
          </View>
          {!readOnly && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Làm mới danh sách"
              disabled={loading}
              onPress={handleRefresh}
              style={({ pressed }) => [
                s.refreshBtn,
                (pressed || loading) && s.pressed,
              ]}
            >
              <CompanyIcon
                name={{
                  ios: "arrow.clockwise",
                  android: "refresh",
                  web: "refresh",
                }}
                size={15}
                color={c.blue}
              />
            </Pressable>
          )}
        </View>

        <Text style={s.helper}>
          {readOnly
            ? "Danh sách bài viết đã lưu và đã thích chỉ hiển thị với chủ tài khoản."
            : isSavedTab
              ? "Danh sách bài viết bạn đã lưu. Bạn có thể mở tùy chọn góc phải bài viết để bỏ lưu."
              : "Danh sách bài viết bạn đã thả tim. Nhấn vào biểu tượng tim để bỏ thích."}
        </Text>

        <View accessibilityRole="tablist" accessibilityLabel="Bài viết đã lưu và đã thích" style={s.subTabBar}>
          {(
            [
              ["saved", "Đã lưu"],
              ["liked", "Đã thích"],
            ] as const
          ).map(([tab, label]) => {
            const active = subTab === tab;
            return (
              <Pressable
                key={tab}
                accessibilityRole="tab"
                accessibilityLabel={label}
                aria-selected={active}
                accessibilityState={{ selected: active }}
                onPress={() => handleSelectSubTab(tab)}
                style={({ pressed }) => [
                  s.subTab,
                  active && s.subTabActive,
                  pressed && s.pressed,
                ]}
              >
                <CompanyIcon
                  name={
                    tab === "saved"
                      ? {
                          ios: active ? "bookmark.fill" : "bookmark",
                          android: active ? "bookmark" : "bookmark_border",
                          web: active ? "bookmark" : "bookmark_border",
                        }
                      : {
                          ios: active ? "heart.fill" : "heart",
                          android: active ? "favorite" : "favorite_border",
                          web: active ? "favorite" : "favorite_border",
                        }
                  }
                  size={15}
                  color={active ? c.blue : c.muted}
                />
                <Text style={[s.subTabLabel, active && s.subTabLabelActive]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      {readOnly ? (
        <Card style={mobile ? s.mobileCard : undefined}>
          <View style={s.emptyState}>
            <View style={s.emptyIcon}>
              <CompanyIcon
                name={{
                  ios: "lock.fill",
                  android: "lock",
                  web: "lock",
                }}
                size={20}
                color={c.blue}
              />
            </View>
            <Text style={s.emptyTitle}>Nội dung riêng tư</Text>
            <Text style={s.emptyDesc}>
              Bạn không thể xem danh sách bài viết đã lưu hoặc đã thích của tài
              khoản khác.
            </Text>
          </View>
        </Card>
      ) : loading ? (
        <Card style={mobile ? s.mobileCard : undefined}>
          <View style={s.centerState}>
            <ActivityIndicator color={c.purple} />
            <Text style={s.helper}>
              {isSavedTab
                ? "Đang tải bài viết đã lưu…"
                : "Đang tải bài viết đã thích…"}
            </Text>
          </View>
        </Card>
      ) : error && posts.length === 0 ? (
        <Card style={mobile ? s.mobileCard : undefined}>
          <Text style={s.error}>{error}</Text>
          <ActionButton
            title="Thử lại"
            variant="outline"
            onPress={handleRefresh}
          />
        </Card>
      ) : posts.length === 0 ? (
        <Card style={mobile ? s.mobileCard : undefined}>
          <View style={s.emptyState}>
            <View style={s.emptyIcon}>
              <CompanyIcon
                name={
                  isSavedTab
                    ? {
                        ios: "bookmark",
                        android: "bookmark_border",
                        web: "bookmark_border",
                      }
                    : {
                        ios: "heart",
                        android: "favorite_border",
                        web: "favorite_border",
                      }
                }
                size={20}
                color={c.blue}
              />
            </View>
            <Text style={s.emptyTitle}>
              {isSavedTab
                ? "Chưa có bài viết đã lưu"
                : "Chưa có bài viết đã thích"}
            </Text>
            <Text style={s.emptyDesc}>
              {isSavedTab
                ? "Khi bạn lưu bài viết trên bảng tin cộng đồng, chúng sẽ xuất hiện tại đây."
                : "Khi bạn thả tim bài viết trên bảng tin cộng đồng, chúng sẽ xuất hiện tại đây."}
            </Text>
          </View>
        </Card>
      ) : (
        <View style={s.feed}>
          {posts.map((post) => {
            const isMenuOpen = openMenuId === post.id;
            const owner =
              !readOnly &&
              (account?.id === post.authorUserId ||
                account?.profile?.id === post.authorUserId);

            return (
              <View
                key={post.id}
                style={[s.cardSlot, isMenuOpen && s.raisedSlot]}
              >
                <CommunityPostCard
                  post={post}
                  menuOpen={isMenuOpen}
                  onMenuChange={(open) => setOpenMenuId(open ? post.id : null)}
                  onOpen={() => {
                    setOpenMenuId(null);
                    setDetailId(post.id);
                  }}
                  onOpenMedia={(index) =>
                    setMedia({ urls: post.mediaUrls ?? [], index })
                  }
                  onLike={() => void handleToggleLike(post.id)}
                  onShare={() =>
                    void shareCommunityPost(
                      post.id,
                      post.description || "UniNet",
                    )
                  }
                  onSave={() => void handleToggleSave(post.id)}
                  onEdit={owner ? () => setEditingPost(post) : undefined}
                  onDelete={owner ? () => setDeleteId(post.id) : undefined}
                  onReport={
                    !owner
                      ? () => {
                          setSelectedReason("");
                          setReportPostId(post.id);
                        }
                      : undefined
                  }
                />
              </View>
            );
          })}

          {!!error && (
            <Card style={mobile ? s.mobileCard : undefined}>
              <Text style={s.error}>{error}</Text>
            </Card>
          )}

          {hasMore && (
            <View style={s.loadMoreWrap}>
              <ActionButton
                title={loadingMore ? "Đang tải thêm..." : "Xem thêm bài viết"}
                variant="outline"
                onPress={handleLoadMore}
              />
            </View>
          )}
        </View>
      )}

      {/* Modal xem chi tiết bài viết & bình luận */}
      <CommentModal
        post={posts.find((post) => post.id === detailId) ?? null}
        onClose={() => setDetailId(null)}
        onToggleReaction={(id) => void handleToggleLike(id)}
        onToggleBookmark={(id) => void handleToggleSave(id)}
        onRequestEdit={(post) => {
          setDetailId(null);
          if (!readOnly) setEditingPost(post);
        }}
        onRequestDelete={(id) => {
          setDetailId(null);
          if (!readOnly) setDeleteId(id);
        }}
        onCommentCountChange={(id, delta) =>
          setPosts((current) =>
            current.map((post) =>
              post.id === id
                ? {
                    ...post,
                    commentCount: Math.max(0, post.commentCount + delta),
                  }
                : post,
            ),
          )
        }
      />

      {/* Lightbox xem ảnh/media */}
      <CommunityMediaLightbox
        urls={media?.urls ?? []}
        index={media?.index ?? null}
        onIndexChange={(index) =>
          setMedia((current) => (current ? { ...current, index } : null))
        }
        onClose={() => setMedia(null)}
      />

      {/* Modal chỉnh sửa bài viết (nếu là bài của chính mình) */}
      <UpdatePostModal
        post={editingPost}
        visible={!!editingPost}
        onClose={() => setEditingPost(null)}
        onUpdated={(updated) =>
          setPosts((current) =>
            current.map((post) => (post.id === updated.id ? updated : post)),
          )
        }
      />

      {/* Modal xác nhận xóa bài viết */}
      <Modal
        visible={!!deleteId}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!actionBusy) setDeleteId(null);
        }}
      >
        <View style={s.popupOverlay}>
          <Pressable
            accessible={false}
            style={StyleSheet.absoluteFill}
            onPress={() => {
              if (!actionBusy) setDeleteId(null);
            }}
          />
          <View style={s.popupContent}>
            <Text style={s.popupTitle}>Xóa bài viết?</Text>
            <View style={s.popupActions}>
              <Pressable
                style={[s.popupBtn, { backgroundColor: "#F3F4F6" }]}
                disabled={actionBusy}
                onPress={() => setDeleteId(null)}
              >
                <Text style={{ color: c.ink, fontWeight: "600" }}>Hủy</Text>
              </Pressable>
              <Pressable
                style={[s.popupBtn, { backgroundColor: c.rose }]}
                disabled={actionBusy}
                onPress={() => void handleConfirmDelete()}
              >
                <Text style={{ color: "#FFF", fontWeight: "600" }}>
                  {actionBusy ? "Đang xóa..." : "Xóa"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal báo cáo bài viết (Radio Buttons giống CommunityScreen) */}
      <Modal
        visible={!!reportPostId}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!actionBusy) {
            setReportPostId(null);
            setSelectedReason("");
          }
        }}
      >
        <View style={[s.popupOverlay, { alignItems: "center" }]}>
          <Pressable
            accessible={false}
            style={StyleSheet.absoluteFill}
            onPress={() => {
              if (!actionBusy) {
                setReportPostId(null);
                setSelectedReason("");
              }
            }}
          />
          <View style={[s.popupContent, { width: "85%", maxWidth: 400 }]}>
            <Text style={s.popupTitle}>Báo cáo bài viết</Text>
            <Text
              style={{
                fontSize: 14,
                color: c.muted,
                marginBottom: 12,
              }}
            >
              Vui lòng chọn một lý do:
            </Text>

            <View style={s.radioGroup}>
              {REPORT_REASONS.map((reason, index) => {
                const isSelected = selectedReason === reason;
                return (
                  <Pressable
                    key={index}
                    style={s.radioRow}
                    onPress={() => setSelectedReason(reason)}
                  >
                    <View
                      style={[
                        s.radioOuter,
                        isSelected && { borderColor: c.blue },
                      ]}
                    >
                      {isSelected && (
                        <View
                          style={[s.radioInner, { backgroundColor: c.blue }]}
                        />
                      )}
                    </View>
                    <Text style={s.radioText}>{reason}</Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={s.popupActions}>
              <Pressable
                style={[s.popupBtn, { backgroundColor: "#F3F4F6" }]}
                disabled={actionBusy}
                onPress={() => {
                  setReportPostId(null);
                  setSelectedReason("");
                }}
              >
                <Text style={{ color: c.ink, fontWeight: "600" }}>Hủy</Text>
              </Pressable>

              <Pressable
                style={[
                  s.popupBtn,
                  {
                    backgroundColor:
                      selectedReason && !actionBusy ? c.blue : "#D1D5DB",
                  },
                ]}
                onPress={() => void handleConfirmReport()}
                disabled={!selectedReason || actionBusy}
              >
                <Text style={{ color: "#FFF", fontWeight: "600" }}>
                  {actionBusy ? "Đang gửi..." : "Gửi"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  container: { gap: 14 },
  mobileCard: { borderRadius: 0, borderLeftWidth: 0, borderRightWidth: 0 },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  headerTextWrap: { flex: 1 },
  refreshBtn: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: "#EEF5FF",
    borderWidth: 1,
    borderColor: c.line,
    alignItems: "center",
    justifyContent: "center",
  },
  subTabBar: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
    padding: 4,
    borderRadius: 12,
    backgroundColor: "#F4F7FC",
    borderWidth: 1,
    borderColor: c.line,
  },
  subTab: {
    flex: 1,
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 9,
    paddingHorizontal: 12,
  },
  subTabActive: {
    backgroundColor: c.white,
    boxShadow: "0px 1px 4px rgba(16,40,75,0.08)",
    elevation: 1,
  },
  subTabLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: c.muted,
  },
  subTabLabelActive: {
    color: c.blue,
  },
  pressed: { opacity: 0.75 },
  centerState: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
  },
  helper: { color: c.muted, fontSize: 11, lineHeight: 16 },
  error: { color: c.rose, fontSize: 12 },
  emptyState: {
    alignItems: "center",
    paddingVertical: 20,
    gap: 8,
  },
  emptyIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#EEF5FF",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: { color: c.ink, fontSize: 13, fontWeight: "800" },
  emptyDesc: {
    color: c.muted,
    fontSize: 11,
    lineHeight: 16,
    textAlign: "center",
    maxWidth: 320,
  },
  feed: { gap: 14 },
  cardSlot: {
    width: "100%",
    paddingHorizontal: Platform.OS === "web" ? 0 : 12,
  },
  raisedSlot: { zIndex: 9999, elevation: 10 },
  loadMoreWrap: {
    alignItems: "center",
    paddingVertical: 6,
  },
  popupOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 20,
  },
  popupContent: {
    backgroundColor: "#FFF",
    borderRadius: 16,
    padding: 20,
  },
  popupTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: c.ink,
    marginBottom: 15,
  },
  popupActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    marginTop: 10,
  },
  popupBtn: {
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 8,
  },
  radioGroup: {
    gap: 12,
    marginVertical: 10,
  },
  radioRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 4,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: "#D1D5DB",
    justifyContent: "center",
    alignItems: "center",
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  radioText: {
    fontSize: 15,
    color: "#374151",
    flex: 1,
  },
});
