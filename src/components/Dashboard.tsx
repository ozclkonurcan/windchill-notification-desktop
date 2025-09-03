import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";
import Notification from "./Notification";
import { useNotification } from "../hooks/useNotification";
import { useUser } from "../components/Context/UserContext";
import { WorkItem } from "../backend/Models/WorkItem";
import ApiConfig from "../config/apiConfig";
import * as signalR from "@microsoft/signalr";

interface UserInfo {
  fullName?: string;
  eMail?: string;
  idA2A2?: string;
}

interface PaginatedResult {
  data: WorkItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

interface DashboardProps {
  onLogout: () => void;
}

const Dashboard: React.FC<DashboardProps> = ({ onLogout }) => {
  const { user } = useUser();
  const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
  const [paginatedData, setPaginatedData] = useState<PaginatedResult | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [activeFilter, setActiveFilter] = useState<
    "all" | "unread" | "read" | "archived"
  >("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [appliedSearchTerm, setAppliedSearchTerm] = useState(""); // Gerçekte uygulanan arama terimi
  const [selectedItems, setSelectedItems] = useState<number[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize] = useState(5);
  const [totalCounts, setTotalCounts] = useState({
    unreadCount: 0,
    readCount: 0,
    archivedCount: 0,
    totalCount: 0,
  });

  /* ---------- REFS ---------- */
  const listenerStartedRef = useRef(false);
  const refreshTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const lastIdsRef = useRef<Set<string>>(new Set());
  const userInfoRef = useRef<UserInfo | null>(null);
  const healthCheckIntervalRef = useRef<NodeJS.Timeout | null>(null);

  /* INTERVAL AYARLARI */
  // Health check fonksiyonunu ayrı yapın
  const startHealthCheck = useCallback(() => {
    // Önceki interval'ı temizle
    if (healthCheckIntervalRef.current) {
      clearInterval(healthCheckIntervalRef.current);
    }

    healthCheckIntervalRef.current = setInterval(async () => {
      try {
        const response = await fetch(
          ApiConfig.getApiUrl("api/workitem/listener-status"),
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("authToken")}`,
            },
          }
        );

        if (!response.ok) {
          console.log(
            "⚠️ API erişilemiyor, SignalR yeniden bağlanmayı deniyor..."
          );
          if (!isListening && user?.idA2A2) {
            startApiListener();
          }
          return;
        }

        const data = await response.json();

        if (!data.success || !data.data.pollingEnabled) {
          console.log("⚠️ Polling durmuş, kullanıcıyı yeniden kaydediyor...");

          // Kullanıcıyı tekrar sisteme kaydet
          const token = localStorage.getItem("authToken");
          await fetch(
            ApiConfig.getApiUrl(`api/workitem/start-listener/${user?.idA2A2}`),
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
            }
          );
        }
      } catch (error) {
        console.log("Health check failed:", error);

        // API erişilemiyor, SignalR yeniden bağlanmayı dene
        if (!isListening && user?.idA2A2) {
          startApiListener();
        }
      }
    }, 30000); // 30 saniye
  }, [user?.idA2A2, isListening]);
  /* INTERVAL AYARLARI */

  /* ---------- SIGNALR CONNECTION ---------- */
  const [connection, setConnection] = useState<signalR.HubConnection | null>(
    null
  );

  const [isApiConfigLoaded, setIsApiConfigLoaded] = useState(false);

  /* ---------- API CONFIG INITIALIZATION ---------- */
  useEffect(() => {
    const initializeApiConfig = async () => {
      try {
        // console.log("🔧 Initializing API Config...");
        await ApiConfig.loadFromConfig();
        // const baseUrl = ApiConfig.getBaseUrl();
        // console.log("✅ API Config loaded, base URL:", baseUrl);
        setIsApiConfigLoaded(true);
      } catch (error) {
        console.error("❌ API Config initialization failed:", error);
        // Fallback olarak işaretli
        setIsApiConfigLoaded(true);
      }
    };

    initializeApiConfig();
  }, []);

  useEffect(() => {
    userInfoRef.current = userInfo;
  }, [userInfo]);

  /* ---------- NOTIFICATION HOOK ---------- */
  const {
    notifications,
    removeNotification,
    showSuccess,
    showError,
    showInfo,
    sendWindowsNotification,
  } = useNotification();

  /* ---------- MEMO: FİLTRELİ LİSTE ---------- */
  const filteredItems = useMemo(() => {
    return paginatedData?.data || [];
  }, [paginatedData]);

  /* ---------- API CALLS ---------- */
  const loadUserData = async (
    showInitialNotif = false,
    page = currentPage,
    resetPage = false
  ) => {
    try {
      // console.log(
      //   "loadUserData called with page:",
      //   page,
      //   "resetPage:",
      //   resetPage
      // );
      setLoading(true);

      if (!user?.username) {
        await showError("Hata", "Kullanıcı bilgisi bulunamadı");
        return;
      }

      // ✅ API Config'in yüklenmesini bekle
      if (!isApiConfigLoaded) {
        // console.log("⏳ Waiting for API config to load...");
        await ApiConfig.ensureConfigLoaded();
        setIsApiConfigLoaded(true);
      }

      const info: UserInfo = {
        fullName: user.displayName,
        eMail: user.email,
        idA2A2: user.idA2A2.toString(),
      };

      const targetPage = resetPage ? 1 : page;
      if (resetPage) {
        // console.log("Resetting page to 1");
        setCurrentPage(1);
      }

      const token = localStorage.getItem("authToken");
      const searchParam = appliedSearchTerm.trim()
        ? `&search=${encodeURIComponent(appliedSearchTerm)}`
        : "";

      // ✅ API URL'i doğru şekilde oluştur
      const apiUrl = ApiConfig.getApiUrl(
        `api/workitem/read-data/${user.idA2A2}?filter=${activeFilter}&page=${targetPage}&pageSize=${pageSize}${searchParam}`
      );

      // console.log("🔗 API call URL:", apiUrl);
      // console.log("🔗 Base URL:", ApiConfig.getBaseUrl());

      // Her 30 saniyede health check
      // setInterval(async () => {
      //   try {
      //     const response = await fetch(
      //       ApiConfig.getApiUrl("api/WorkItem/health-check")
      //     );
      //     const data = await response.json();

      //     if (!data.success || !data.pollingEnabled) {
      //       console.log("⚠️ Polling durmuş, yeniden başlatılıyor...");
      //       await fetch(
      //         ApiConfig.getApiUrl("api/WorkItem/force-restart-polling"),
      //         {
      //           method: "POST",
      //         }
      //       );
      //     }
      //   } catch (error) {
      //     console.log("Health check failed:", error);
      //   }
      // }, 30000);

      const workItemsResponse = await fetch(apiUrl, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (workItemsResponse.ok) {
        const workItemsResult = await workItemsResponse.json();
        // console.log("API response:", workItemsResult);

        if (workItemsResult.success && workItemsResult.data) {
          setPaginatedData(workItemsResult.data);
          // console.log("Pagination data set:", workItemsResult.data);

          if (showInitialNotif && workItemsResult.data.data) {
            const unreadTasks = workItemsResult.data.data.filter(
              (task: WorkItem) => !task.isRead && !task.isArchived
            );
            if (unreadTasks.length > 0) {
              await showInfo(
                "PTC Windchill - Mevcut Görevler",
                `${unreadTasks.length} okunmamış göreviniz var.`,
                true
              );
            }
          }
        }
      } else {
        console.error("API response not ok:", workItemsResponse.status);
        console.error("Response text:", await workItemsResponse.text());
      }

      await loadTotalCounts();
      setUserInfo(info);
    } catch (error: unknown) {
      const err = error as Error;
      // console.error("loadUserData error:", err);
      await showError(
        "Hata",
        `Kullanıcı verileri yüklenemedi: ${err.message || err}`
      );
    } finally {
      setLoading(false);
    }
  };

  const loadTotalCounts = async () => {
    try {
      // ✅ API Config'in yüklenmesini garanti et
      await ApiConfig.ensureConfigLoaded();

      const token = localStorage.getItem("authToken");
      const filters = ["unread", "read", "archived", "all"];
      const counts = {
        unreadCount: 0,
        readCount: 0,
        archivedCount: 0,
        totalCount: 0,
      };

      for (const filter of filters) {
        // ✅ ApiConfig kullanarak URL oluştur
        const apiUrl = ApiConfig.getApiUrl(
          `api/workitem/read-data/${user?.idA2A2}?filter=${filter}&page=1&pageSize=1`
        );

        // console.log(`🔗 Total counts API URL (${filter}):`, apiUrl);

        const response = await fetch(apiUrl, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
        });

        if (response.ok) {
          const result = await response.json();
          if (result.success && result.data) {
            switch (filter) {
              case "unread":
                counts.unreadCount = result.data.totalCount;
                break;
              case "read":
                counts.readCount = result.data.totalCount;
                break;
              case "archived":
                counts.archivedCount = result.data.totalCount;
                break;
              case "all":
                counts.totalCount = result.data.totalCount;
                break;
            }
          }
        } else {
          console.error(`Total counts API error (${filter}):`, response.status);
        }
      }

      setTotalCounts(counts);
    } catch (error) {
      console.error("Toplam sayılar yüklenirken hata:", error);
    }
  };

  /* ---------- SEARCH FUNCTIONS ---------- */
  const handleSearch = () => {
    setAppliedSearchTerm(searchTerm);
    setCurrentPage(1);
  };

  const handleSearchKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const clearSearch = () => {
    setSearchTerm("");
    setAppliedSearchTerm("");
    setCurrentPage(1);
  };

  /*LOGOUT */
  const handleLogoutWithCleanup = async () => {
    try {
      console.log("👋 Logout cleanup başlıyor...");

      // Cleanup işlemleri
      if (user?.idA2A2) {
        const token = localStorage.getItem("authToken");

        // Kullanıcıyı polling sisteminden çıkar
        try {
          await fetch(
            ApiConfig.getApiUrl(`api/workitem/stop-listener/${user.idA2A2}`),
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
            }
          );

          // Health check'i durdur
          if (healthCheckIntervalRef.current) {
            clearInterval(healthCheckIntervalRef.current);
          }
          console.log("✅ User removed from polling system");
        } catch (error) {
          console.error("❌ Error removing user from polling:", error);
        }
      }

      // SignalR bağlantısını temizle
      if (connection) {
        try {
          if (user?.idA2A2) {
            await connection.invoke("LeaveUserGroup", user.idA2A2.toString());
            console.log("✅ Left SignalR group");
          }
          await connection.stop();
          console.log("✅ SignalR connection stopped");
        } catch (error) {
          console.error("❌ SignalR cleanup error:", error);
        }
      }

      // Timeout'ları temizle
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }

      console.log("✅ Logout cleanup tamamlandı");
    } catch (error) {
      console.error("❌ Logout cleanup error:", error);
    } finally {
      // Her durumda çıkış yap - App.tsx'den gelen prop'u kullan
      onLogout();
    }
  };
  /*LOGOUT */

  /* ---------- API SIGNALR LISTENER ---------- */

  /* ---------- API SIGNALR LISTENER ---------- */
  // startApiListener fonksiyonunu güncelleyin:

  const startApiListener = async () => {
    try {
      if (listenerStartedRef.current) return;

      await ApiConfig.ensureConfigLoaded();

      const token = localStorage.getItem("authToken");
      if (!token) {
        showError("Hata", "Token bulunamadı, lütfen tekrar giriş yapın");
        onLogout();
        return;
      }

      // Global listener sistemine bu kullanıcıyı kaydet
      const startListenerUrl = ApiConfig.getApiUrl(
        `api/workitem/start-listener/${user?.idA2A2}`
      );

      console.log("🔗 Starting global listener for user:", user?.idA2A2);

      const startResponse = await fetch(startListenerUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (!startResponse.ok) {
        throw new Error("Global listener sistemine kayıt yapılamadı");
      }

      const startResult = await startResponse.json();
      console.log("📡 Global listener response:", startResult);

      // SignalR connection kurma
      const hubUrl = ApiConfig.getApiUrl("hubs/notification").replace(
        "/api/",
        "/"
      );

      const newConnection = new signalR.HubConnectionBuilder()
        .withUrl(hubUrl, {
          withCredentials: true,
          accessTokenFactory: () => localStorage.getItem("authToken") || "",
          transport: signalR.HttpTransportType.WebSockets,
          skipNegotiation: true,
        })
        .withAutomaticReconnect({
          nextRetryDelayInMilliseconds: (retryContext) => {
            const delays = [0, 2000, 10000, 30000, 60000];
            return delays[retryContext.previousRetryCount] || 60000;
          },
        })
        .configureLogging(signalR.LogLevel.Warning)
        .build();

      // Connection state handlers
      newConnection.onreconnecting((error) => {
        console.warn("SignalR reconnecting:", error?.message);
        setIsListening(false);
        showInfo("Bağlantı", "SignalR yeniden bağlanıyor...");
      });

      newConnection.onreconnected(async (connectionId) => {
        console.log("SignalR reconnected:", connectionId);
        setIsListening(true);
        showSuccess("Bağlantı", "SignalR yeniden bağlandı");

        // Kullanıcıyı tekrar global sisteme kaydet ve gruba katıl
        if (user?.idA2A2) {
          try {
            const token = localStorage.getItem("authToken");
            await fetch(
              ApiConfig.getApiUrl(`api/workitem/start-listener/${user.idA2A2}`),
              {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${token}`,
                  "Content-Type": "application/json",
                },
              }
            );

            await newConnection.invoke("JoinUserGroup", user.idA2A2.toString());
          } catch (err) {
            console.error("Reconnection registration error:", err);
          }
        }
      });

      newConnection.onclose(async (error) => {
        console.error("SignalR connection closed:", error?.message);
        setIsListening(false);
        listenerStartedRef.current = false;
        showError("Bağlantı", "SignalR bağlantısı koptu");

        // Kullanıcıyı global sistemden çıkar
        if (user?.idA2A2) {
          try {
            const token = localStorage.getItem("authToken");
            await fetch(
              ApiConfig.getApiUrl(`api/workitem/stop-listener/${user.idA2A2}`),
              {
                method: "POST",
                headers: {
                  Authorization: `Bearer ${token}`,
                  "Content-Type": "application/json",
                },
              }
            );
          } catch (err) {
            console.error("Cleanup error on close:", err);
          }
        }

        // Yeniden bağlanmayı dene
        setTimeout(() => {
          if (!listenerStartedRef.current && user?.idA2A2) {
            startApiListener();
          }
        }, 30000);
      });

      // Event handlers - önceki kodunuzla aynı
      newConnection.on("Connected", (data) => {
        console.log("✅ SignalR Connected:", data.message);
      });

      newConnection.on("JoinedUserGroup", (data) => {
        console.log("✅ Joined User Group:", data.message);
      });

      newConnection.on("LeftUserGroup", (data) => {
        console.log("👋 Left User Group:", data.message);
      });

      newConnection.on("Error", (data) => {
        console.error("❌ SignalR Error:", data.message);
        showError("SignalR Hatası", data.message || data.error);
      });

      newConnection.on("Pong", () => {
        console.log("🏓 Pong received from API");
      });

      // Geliştirilmiş notification handler
      newConnection.on("ReceiveNotification", (notification) => {
        console.log("📨 Global notification received:", notification);

        if (
          notification.message === "Heartbeat ping" ||
          notification.type === "heartbeat"
        ) {
          return;
        }

        // Geliştirilmiş duplicate control
        const workItemId = notification.data?.[0]?.IdA2A2;
        const timestamp = notification.timestamp;
        const uniqueId = `${workItemId}_${timestamp}_${user?.idA2A2}`;

        // Son 3 dakika içinde aynı görev için bildirim varsa atla
        const threeMinutesAgo = Date.now() - 3 * 60 * 1000;
        const recentNotifications = Array.from(lastIdsRef.current).filter(
          (id) => {
            const parts = id.split("_");
            const notifTimestamp = parseInt(parts[1]) || 0;
            return notifTimestamp > threeMinutesAgo;
          }
        );

        const isDuplicate = recentNotifications.some((id) => {
          const parts = id.split("_");
          const itemId = parts[0];
          const userId = parts[2];
          return (
            itemId === workItemId?.toString() &&
            userId === user?.idA2A2?.toString()
          );
        });

        if (isDuplicate) {
          console.log(
            `🚫 Duplicate notification blocked for WorkItem: ${workItemId}`
          );
          return;
        }

        // ID'yi kaydet
        lastIdsRef.current.add(uniqueId);

        // Cache'i temiz tut (son 100 notification)
        if (lastIdsRef.current.size > 100) {
          const oldestIds = Array.from(lastIdsRef.current).slice(0, 50);
          oldestIds.forEach((id) => lastIdsRef.current.delete(id));
        }

        const title =
          notification.title || `PTC Windchill - Görev #${workItemId}`;
        const msg = notification.message || "Yeni görev atandı";

        console.log(
          `✅ Showing notification for WorkItem: ${workItemId}, User: ${user?.idA2A2}`
        );
        sendWindowsNotification(title, msg);

        if (userInfoRef.current?.idA2A2) {
          clearTimeout(refreshTimeoutRef.current as NodeJS.Timeout);
          refreshTimeoutRef.current = setTimeout(
            () => loadUserData(false, currentPage),
            2000
          );
        }
      });

      // Connection başlat
      await newConnection.start();
      console.log("✅ SignalR connection started successfully");

      setConnection(newConnection);

      console.log("🔗 Hub URL:", hubUrl);
      console.log("🎯 User ID:", user?.idA2A2);

      // Test ping
      await newConnection.invoke("Ping");
      console.log("📡 Ping sent successfully");

      // Kullanıcı grubuna katıl
      if (user?.idA2A2) {
        console.log("🔧 Joining user group with ID:", user.idA2A2.toString());
        await newConnection.invoke("JoinUserGroup", user.idA2A2.toString());
        console.log("✅ Successfully joined user group: User_" + user.idA2A2);
      }

      listenerStartedRef.current = true;
      setIsListening(true);
      showSuccess(
        "Global Dinleyici",
        "Global API dinleyici sistemine bağlandı"
      );

      // Listener durumunu kontrol et
      const statusResponse = await fetch(
        ApiConfig.getApiUrl("api/workitem/listener-status"),
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      if (statusResponse.ok) {
        const statusData = await statusResponse.json();
        console.log("📊 Global listener status:", statusData.data);
      }
    } catch (error) {
      console.error("API SignalR connection error:", error);
      listenerStartedRef.current = false;
      showError("Hata", "Global API SignalR sistemi bağlantı hatası");

      setTimeout(() => {
        if (!listenerStartedRef.current && user?.idA2A2) {
          startApiListener();
        }
      }, 30000);
    }
  };

  // const startApiListener = async () => {
  //   try {
  //     if (listenerStartedRef.current) return;

  //     // ✅ API Config'in yüklenmesini garanti et
  //     await ApiConfig.ensureConfigLoaded();

  //     const token = localStorage.getItem("authToken");
  //     if (!token) {
  //       showError("Hata", "Token bulunamadı, lütfen tekrar giriş yapın");
  //       onLogout();
  //       return;
  //     }

  //     // ✅ ApiConfig kullanarak URL oluştur
  //     const startApiUrl = ApiConfig.getApiUrl(
  //       `api/workitem/start-listener/${user?.idA2A2}`
  //     );
  //     // const hubUrl = ApiConfig.getApiUrl("hubs/notification");
  //     // const hubUrl = ApiConfig.getHubUrl("hubs/notification");
  //     const hubUrl = ApiConfig.getApiUrl("hubs/notification").replace(
  //       "/api/",
  //       "/"
  //     );
  //     // console.log("🔗 Start listener URL:", startApiUrl);
  //     // console.log("🔗 SignalR hub URL:", hubUrl);

  //     const startResponse = await fetch(startApiUrl, {
  //       method: "POST",
  //       headers: {
  //         Authorization: `Bearer ${token}`,
  //         "Content-Type": "application/json",
  //       },
  //     });

  //     if (!startResponse.ok) {
  //       throw new Error("API listener başlatılamadı");
  //     }

  //     const newConnection = new signalR.HubConnectionBuilder()
  //       .withUrl(hubUrl, {
  //         withCredentials: true,
  //         accessTokenFactory: () => localStorage.getItem("authToken") || "",
  //         transport: signalR.HttpTransportType.WebSockets,
  //         skipNegotiation: true,
  //       })
  //       // ✅ Otomatik yeniden bağlanma
  //       .withAutomaticReconnect({
  //         nextRetryDelayInMilliseconds: (retryContext) => {
  //           const delays = [0, 2000, 10000, 30000, 60000];
  //           return delays[retryContext.previousRetryCount] || 60000;
  //         },
  //       })
  //       .configureLogging(signalR.LogLevel.Warning)
  //       .build();

  //     // ✅ Connection state handlers
  //     newConnection.onreconnecting((error) => {
  //       console.warn("SignalR reconnecting:", error?.message);
  //       setIsListening(false);
  //       showInfo("Bağlantı", "SignalR yeniden bağlanıyor...");
  //     });

  //     newConnection.onreconnected((connectionId) => {
  //       console.log("SignalR reconnected:", connectionId);
  //       setIsListening(true);
  //       showSuccess("Bağlantı", "SignalR yeniden bağlandı");

  //       // Kullanıcı grubuna tekrar katıl
  //       if (user?.idA2A2) {
  //         newConnection
  //           .invoke("JoinUserGroup", user.idA2A2.toString())
  //           .catch((err) => console.error("JoinUserGroup error:", err));
  //       }
  //     });

  //     newConnection.onclose((error) => {
  //       console.error("SignalR connection closed:", error?.message);
  //       setIsListening(false);
  //       listenerStartedRef.current = false;
  //       showError("Bağlantı", "SignalR bağlantısı koptu");

  //       // 30 saniye sonra yeniden bağlanmayı dene
  //       setTimeout(() => {
  //         if (!listenerStartedRef.current && user?.idA2A2) {
  //           startApiListener();
  //         }
  //       }, 30000);
  //     });

  //     newConnection.on("ReceiveNotification", (notification) => {
  //       console.log("API SignalR notification received:", notification);

  //       // Heartbeat mesajlarını filtrele
  //       if (
  //         notification.message === "Heartbeat ping" ||
  //         notification.type === "heartbeat"
  //       ) {
  //         return;
  //       }

  //       const notificationId = `${notification.id}-${Date.now()}`;
  //       if (lastIdsRef.current.has(notificationId)) return;
  //       lastIdsRef.current.add(notificationId);
  //       if (lastIdsRef.current.size > 50) {
  //         const [f] = lastIdsRef.current;
  //         lastIdsRef.current.delete(f);
  //       }

  //       const title =
  //         notification.title ||
  //         `PTC Windchill - Görev #${notification.data?.[0]?.IdA2A2}`;
  //       const msg = notification.message || "Yeni görev atandı";

  //       sendWindowsNotification(title, msg);

  //       if (userInfoRef.current?.idA2A2) {
  //         clearTimeout(refreshTimeoutRef.current as NodeJS.Timeout);
  //         refreshTimeoutRef.current = setTimeout(
  //           () => loadUserData(false, currentPage),
  //           2000
  //         );
  //       }
  //     });

  //     await newConnection.start();

  //     // Kullanıcı grubuna katıl
  //     // Kullanıcı grubuna katıl
  //     if (user?.idA2A2) {
  //       console.log("🔧 Joining user group with ID:", user.idA2A2.toString());
  //       await connection.invoke("JoinUserGroup", user.idA2A2.toString());
  //       console.log("✅ Successfully joined user group: User_" + user.idA2A2);
  //     } else {
  //       console.error("❌ User ID not found for SignalR group join!");
  //     }

  //     // if (user?.idA2A2) {
  //     //   await newConnection.invoke("JoinUserGroup", user.idA2A2.toString());
  //     // }

  //     setConnection(newConnection);
  //     listenerStartedRef.current = true;
  //     setIsListening(true);
  //     showSuccess("API Dinleyici", "API SignalR dinleyicisi aktif.");
  //   } catch (error) {
  //     console.error("API SignalR connection error:", error);
  //     listenerStartedRef.current = false;
  //     showError("Hata", "API SignalR bağlantısı kurulamadı");

  //     // 30 saniye sonra tekrar dene
  //     setTimeout(() => {
  //       if (!listenerStartedRef.current && user?.idA2A2) {
  //         startApiListener();
  //       }
  //     }, 30000);
  //   }
  // };

  //Eski startApiListener fonksiyonu yedek
  // const startApiListener = async () => {
  //   try {
  //     if (listenerStartedRef.current) return;

  //     // ✅ API Config'in yüklenmesini garanti et
  //     await ApiConfig.ensureConfigLoaded();

  //     const token = localStorage.getItem("authToken");

  //     // ✅ ApiConfig kullanarak URL oluştur
  //     const startApiUrl = ApiConfig.getApiUrl(
  //       `api/workitem/start-listener/${user?.idA2A2}`
  //     );
  //     const hubUrl = ApiConfig.getApiUrl("hubs/notification");

  //     console.log("🔗 Start listener URL:", startApiUrl);
  //     console.log("🔗 SignalR hub URL:", hubUrl);

  //     const startResponse = await fetch(startApiUrl, {
  //       method: "POST",
  //       headers: {
  //         Authorization: `Bearer ${token}`,
  //         "Content-Type": "application/json",
  //       },
  //     });

  //     if (!startResponse.ok) {
  //       throw new Error("API listener başlatılamadı");
  //     }

  //     const newConnection = new signalR.HubConnectionBuilder()
  //       .withUrl(hubUrl, {
  //         withCredentials: true,
  //         accessTokenFactory: () => token || "",
  //       })
  //       .build();

  //     newConnection.on("ReceiveNotification", (notification) => {
  //       console.log("API SignalR notification received:", notification);

  //       const notificationId = `${notification.id}-${Date.now()}`;
  //       if (lastIdsRef.current.has(notificationId)) return;
  //       lastIdsRef.current.add(notificationId);
  //       if (lastIdsRef.current.size > 50) {
  //         const [f] = lastIdsRef.current;
  //         lastIdsRef.current.delete(f);
  //       }

  //       const title =
  //         notification.title ||
  //         `PTC Windchill - Görev #${notification.data?.[0]?.IdA2A2}`;
  //       const msg = notification.message || "Yeni görev atandı";

  //       sendWindowsNotification(title, msg);

  //       if (userInfoRef.current?.idA2A2) {
  //         clearTimeout(refreshTimeoutRef.current as NodeJS.Timeout);
  //         refreshTimeoutRef.current = setTimeout(
  //           () => loadUserData(false, currentPage),
  //           2000
  //         );
  //       }
  //     });

  //     await newConnection.start();
  //     setConnection(newConnection);
  //     listenerStartedRef.current = true;
  //     setIsListening(true);
  //     showSuccess("API Dinleyici", "API SignalR dinleyicisi aktif.");
  //   } catch (error) {
  //     console.error("API SignalR connection error:", error);
  //     showError("Hata", "API SignalR bağlantısı kurulamadı");
  //   }
  // };

  /* ---------- MOUNT / UNMOUNT ---------- */

  // Health check'i sadece bağlantı kurulduktan sonra başlat
  useEffect(() => {
    if (user?.username && isApiConfigLoaded && isListening) {
      startHealthCheck();
    }

    return () => {
      if (healthCheckIntervalRef.current) {
        clearInterval(healthCheckIntervalRef.current);
      }
    };
  }, [user?.username, isApiConfigLoaded, isListening, startHealthCheck]);
  //Yeni Cleanup kodu
  useEffect(() => {
    return () => {
      if (connection && user?.idA2A2) {
        // Kullanıcıyı global sistemden çıkar
        const token = localStorage.getItem("authToken");
        fetch(
          ApiConfig.getApiUrl(`api/workitem/stop-listener/${user.idA2A2}`),
          {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
          }
        ).catch(console.error);

        // SignalR grubundan çıkar
        connection
          .invoke("LeaveUserGroup", user.idA2A2.toString())
          .catch((err) => console.error("LeaveUserGroup error:", err));

        connection.stop();
      }
    };
  }, [connection, user?.idA2A2]);
  //Eski Cleanup kodu yedek
  // useEffect(() => {
  //   return () => {
  //     if (connection) {
  //       connection.stop();
  //     }
  //   };
  // }, [connection]);

  // beforeunload event'i için
  useEffect(() => {
    const handleBeforeUnload = async () => {
      if (user?.idA2A2) {
        try {
          const token = localStorage.getItem("authToken");

          // Kullanıcıyı global sistemden çıkar
          await fetch(
            ApiConfig.getApiUrl(`api/workitem/stop-listener/${user.idA2A2}`),
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${token}`,
                "Content-Type": "application/json",
              },
            }
          );

          if (connection) {
            await connection.invoke("LeaveUserGroup", user.idA2A2.toString());
          }
        } catch (error) {
          console.error("Cleanup error:", error);
        }
      }
    };

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [connection, user?.idA2A2]);

  useEffect(() => {
    return () => {
      if (refreshTimeoutRef.current) {
        clearTimeout(refreshTimeoutRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (user?.username && isApiConfigLoaded) {
      loadUserData(true, 1, true);
      const t = setTimeout(() => startApiListener(), 3000);
      return () => clearTimeout(t);
    }
  }, [user?.username, isApiConfigLoaded]); // ✅ isApiConfigLoaded dependency eklendi

  useEffect(() => {
    if (user?.username && isApiConfigLoaded) {
      loadUserData(false, 1, true);
    }
  }, [activeFilter, appliedSearchTerm, isApiConfigLoaded]); // ✅ isApiConfigLoaded dependency eklendi

  useEffect(() => {
    if (user?.username && isApiConfigLoaded) {
      // console.log("currentPage useEffect triggered with page:", currentPage);
      loadUserData(false, currentPage);
    }
  }, [currentPage, isApiConfigLoaded]); // ✅ isApiConfigLoaded dependency eklendi

  const markAsRead = async (idA2A2: number) => {
    try {
      await ApiConfig.ensureConfigLoaded(); // ✅ Config garantisi

      const token = localStorage.getItem("authToken");
      const apiUrl = ApiConfig.getApiUrl(`api/workitem/update-task/${idA2A2}`);

      // console.log("🔗 Mark as read URL:", apiUrl);

      const response = await fetch(apiUrl, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ action: "read" }),
      });

      const result = await response.json();

      if (result.success) {
        await showSuccess("Başarılı", "Görev okundu olarak işaretlendi");
        await loadTotalCounts();

        if (activeFilter === "unread" && filteredItems.length === 1) {
          setActiveFilter("all");
          setCurrentPage(1);
        } else {
          await loadUserData(false, currentPage);
        }
      } else {
        await showError("Hata", `Görev güncellenemedi: ${result.message}`);
      }
    } catch (error) {
      const err = error as Error;
      await showError("Hata", `Görev güncellenemedi: ${err.message}`);
    }
  };

  const archiveItem = async (idA2A2: number) => {
    try {
      await ApiConfig.ensureConfigLoaded();
      const token = localStorage.getItem("authToken");
      const response = await fetch(
        ApiConfig.getApiUrl(`api/workitem/update-task/${idA2A2}`),
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ action: "archive" }),
        }
      );

      const result = await response.json();

      if (result.success) {
        await showSuccess("Başarılı", "Görev arşivlendi");

        // Önce sayıları güncelle
        await loadTotalCounts();

        // Eğer mevcut filtrede son görevse, "tümü" filtresine geç
        if (filteredItems.length === 1 && activeFilter !== "all") {
          setActiveFilter("all");
          setCurrentPage(1);
        } else {
          // Normal veri yenileme
          await loadUserData(false, currentPage);
        }
      } else {
        await showError("Hata", `Görev güncellenemedi: ${result.message}`);
      }
    } catch (error) {
      const err = error as Error;
      await showError("Hata", `Görev güncellenemedi: ${err.message}`);
    }
  };

  const restoreFromArchive = async (idA2A2: number) => {
    try {
      await ApiConfig.ensureConfigLoaded();
      const token = localStorage.getItem("authToken");
      const response = await fetch(
        ApiConfig.getApiUrl(`api/workitem/update-task/${idA2A2}`),
        {
          method: "PUT",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ action: "unarchive" }),
        }
      );

      const result = await response.json();

      if (result.success) {
        await showSuccess("Başarılı", "Görev arşivden çıkarıldı");
        loadUserData(false, currentPage);
      } else {
        await showError("Hata", `Görev güncellenemedi: ${result.message}`);
      }
    } catch (error) {
      const err = error as Error;
      await showError("Hata", `Görev güncellenemedi: ${err.message}`);
    }
  };

  const toggleItemSelection = (idA2A2: number) => {
    setSelectedItems((prev) =>
      prev.includes(Number(idA2A2))
        ? prev.filter((itemId) => itemId !== Number(idA2A2))
        : [...prev, Number(idA2A2)]
    );
  };

  const bulkMarkAsRead = async () => {
    try {
      await ApiConfig.ensureConfigLoaded();
      const token = localStorage.getItem("authToken");
      await Promise.all(
        selectedItems.map((itemId) =>
          fetch(ApiConfig.getApiUrl(`api/workitem/update-task/${itemId}`), {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ action: "read" }),
          })
        )
      );

      setSelectedItems([]);
      await showSuccess(
        "Başarılı",
        `${selectedItems.length} görev okundu olarak işaretlendi`
      );

      // Önce sayıları güncelle
      await loadTotalCounts();

      // Eğer "okunmamış" filtresindeyse ve tüm görevler işaretlendiyse, "tümü" filtresine geç
      if (
        activeFilter === "unread" &&
        selectedItems.length === filteredItems.length
      ) {
        setActiveFilter("all");
        setCurrentPage(1);
      } else {
        // Normal veri yenileme
        await loadUserData(false, currentPage);
      }
    } catch (error) {
      const err = error as Error;
      await showError("Hata", `Toplu işlem hatası: ${err.message}`);
    }
  };

  const bulkArchive = async () => {
    try {
      await ApiConfig.ensureConfigLoaded();
      const token = localStorage.getItem("authToken");
      await Promise.all(
        selectedItems.map((itemId) =>
          fetch(ApiConfig.getApiUrl(`api/workitem/update-task/${itemId}`), {
            method: "PUT",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ action: "archive" }),
          })
        )
      );

      setSelectedItems([]);
      await showSuccess("Başarılı", `${selectedItems.length} görev arşivlendi`);

      // Önce sayıları güncelle
      await loadTotalCounts();

      // Eğer mevcut filtrede tüm görevler arşivlendiyse, "tümü" filtresine geç
      if (
        selectedItems.length === filteredItems.length &&
        activeFilter !== "all"
      ) {
        setActiveFilter("all");
        setCurrentPage(1);
      } else {
        // Normal veri yenileme
        await loadUserData(false, currentPage);
      }
    } catch (error) {
      const err = error as Error;
      await showError("Hata", `Toplu işlem hatası: ${err.message}`);
    }
  };

  const handlePageChange = (newPage: number) => {
    // console.log("handlePageChange called with:", newPage); // Debug
    // console.log("Current page:", currentPage); // Debug
    // console.log("Total pages:", paginatedData?.totalPages); // Debug

    if (
      newPage >= 1 &&
      newPage <= (paginatedData?.totalPages || 1) &&
      newPage !== currentPage
    ) {
      // console.log("Page change accepted, setting to:", newPage); // Debug
      setCurrentPage(newPage);
      setSelectedItems([]);

      // Sayfayı yukarıya kaydır
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      console.log("Page change rejected"); // Debug
    }
  };

  // İyileştirilmiş Pagination komponenti
  const renderPagination = () => {
    if (!paginatedData || paginatedData.totalPages <= 1) return null;

    const { page, totalPages, hasPreviousPage, hasNextPage } = paginatedData;

    // console.log(
    //   "Pagination render - Current page:",
    //   page,
    //   "Total pages:",
    //   totalPages
    // ); // Debug için

    return (
      <div className="bg-gray-800 border-t border-gray-700">
        {/* Mobil pagination */}
        <div className="flex items-center justify-between px-4 py-3 sm:hidden">
          <div className="flex flex-1 justify-between">
            <button
              onClick={(e) => {
                e.preventDefault();
                // console.log("Mobile previous clicked, going to:", page - 1); // Debug
                handlePageChange(page - 1);
              }}
              disabled={!hasPreviousPage}
              className={`relative inline-flex items-center px-4 py-2 text-sm font-medium rounded-md ${
                hasPreviousPage
                  ? "bg-gray-700 text-gray-300 hover:bg-gray-600 active:bg-gray-500"
                  : "bg-gray-800 text-gray-500 cursor-not-allowed"
              } transition-colors duration-200`}
            >
              <i className="fas fa-chevron-left mr-2"></i>
              Önceki
            </button>
            <span className="relative inline-flex items-center px-4 py-2 text-sm font-medium text-gray-400">
              {page} / {totalPages}
            </span>
            <button
              onClick={(e) => {
                e.preventDefault();
                // console.log("Mobile next clicked, going to:", page + 1); // Debug
                handlePageChange(page + 1);
              }}
              disabled={!hasNextPage}
              className={`relative inline-flex items-center px-4 py-2 text-sm font-medium rounded-md ${
                hasNextPage
                  ? "bg-gray-700 text-gray-300 hover:bg-gray-600 active:bg-gray-500"
                  : "bg-gray-800 text-gray-500 cursor-not-allowed"
              } transition-colors duration-200`}
            >
              Sonraki
              <i className="fas fa-chevron-right ml-2"></i>
            </button>
          </div>
        </div>

        {/* Desktop pagination */}
        <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between px-6 py-4">
          <div>
            <p className="text-sm text-gray-400">
              <span className="font-medium">{(page - 1) * pageSize + 1}</span>
              {" - "}
              <span className="font-medium">
                {Math.min(page * pageSize, paginatedData.totalCount)}
              </span>{" "}
              toplam{" "}
              <span className="font-medium">{paginatedData.totalCount}</span>{" "}
              sonuçtan
            </p>
          </div>

          <div>
            <nav
              className="isolate inline-flex -space-x-px rounded-md shadow-sm"
              aria-label="Pagination"
            >
              {/* İlk sayfa butonu - her zaman göster eğer 1. sayfada değilsek */}
              {page > 1 && (
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    // console.log("First page clicked, going to: 1"); // Debug
                    handlePageChange(1);
                  }}
                  className="relative inline-flex items-center rounded-l-md px-3 py-2 text-sm font-semibold text-gray-300 bg-gray-700 hover:bg-gray-600 focus:z-20 focus:outline-offset-0 transition-colors duration-200"
                  title="İlk sayfa"
                >
                  <span className="flex items-center">
                    <i className="fas fa-angle-double-left mr-1"></i>
                    <span>1</span>
                  </span>
                </button>
              )}

              {/* Önceki sayfa butonu */}
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  // console.log("Previous clicked, going to:", page - 1); // Debug
                  handlePageChange(page - 1);
                }}
                disabled={!hasPreviousPage}
                className={`relative inline-flex items-center px-3 py-2 text-sm font-semibold transition-colors duration-200 ${
                  page === 1 ? "rounded-l-md" : ""
                } ${
                  hasPreviousPage
                    ? "text-gray-300 bg-gray-700 hover:bg-gray-600 focus:z-20"
                    : "text-gray-500 bg-gray-800 cursor-not-allowed"
                }`}
                title="Önceki sayfa"
              >
                <span className="flex items-center">
                  <i className="fas fa-chevron-left"></i>
                  <span className="ml-1 hidden sm:inline">Önceki</span>
                </span>
              </button>

              {/* Sayfa numaraları - basitleştirilmiş */}
              {(() => {
                const pages = [];
                const maxVisiblePages = 5;
                let startPage, endPage;

                if (totalPages <= maxVisiblePages) {
                  // Eğer toplam sayfa sayısı 5'ten azsa, hepsini göster
                  startPage = 1;
                  endPage = totalPages;
                } else {
                  // Aksi takdirde, mevcut sayfa etrafında 5 sayfa göster
                  const halfVisible = Math.floor(maxVisiblePages / 2);
                  startPage = Math.max(1, page - halfVisible);
                  endPage = Math.min(
                    totalPages,
                    startPage + maxVisiblePages - 1
                  );

                  // Sağ tarafa yeterli sayfa yoksa sol tarafı genişlet
                  if (endPage - startPage < maxVisiblePages - 1) {
                    startPage = Math.max(1, endPage - maxVisiblePages + 1);
                  }
                }

                // Sayfa butonlarını oluştur
                for (let i = startPage; i <= endPage; i++) {
                  pages.push(
                    <button
                      key={i}
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        // console.log("Page number clicked:", i); // Debug
                        handlePageChange(i);
                      }}
                      className={`relative inline-flex items-center px-4 py-2 text-sm font-semibold transition-colors duration-200 focus:z-20 ${
                        i === page
                          ? "z-10 bg-blue-600 text-white focus:outline-offset-0 shadow-lg"
                          : "text-gray-300 bg-gray-700 hover:bg-gray-600"
                      }`}
                      title={`Sayfa ${i}`}
                    >
                      {i}
                    </button>
                  );
                }

                return pages;
              })()}

              {/* Sonraki sayfa butonu */}
              <button
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  // console.log("Next clicked, going to:", page + 1); // Debug
                  handlePageChange(page + 1);
                }}
                disabled={!hasNextPage}
                className={`relative inline-flex items-center px-3 py-2 text-sm font-semibold transition-colors duration-200 ${
                  page === totalPages ? "rounded-r-md" : ""
                } ${
                  hasNextPage
                    ? "text-gray-300 bg-gray-700 hover:bg-gray-600 focus:z-20"
                    : "text-gray-500 bg-gray-800 cursor-not-allowed"
                }`}
                title="Sonraki sayfa"
              >
                <span className="flex items-center">
                  <span className="mr-1 hidden sm:inline">Sonraki</span>
                  <i className="fas fa-chevron-right"></i>
                </span>
              </button>

              {/* Son sayfa butonu - her zaman göster eğer son sayfada değilsek */}
              {page < totalPages && (
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    // console.log("Last page clicked, going to:", totalPages); // Debug
                    handlePageChange(totalPages);
                  }}
                  className="relative inline-flex items-center rounded-r-md px-3 py-2 text-sm font-semibold text-gray-300 bg-gray-700 hover:bg-gray-600 focus:z-20 focus:outline-offset-0 transition-colors duration-200"
                  title="Son sayfa"
                >
                  <span className="flex items-center">
                    <span>{totalPages}</span>
                    <i className="fas fa-angle-double-right ml-1"></i>
                  </span>
                </button>
              )}
            </nav>
          </div>
        </div>
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-500 border-t-transparent mx-auto mb-4"></div>
          <div className="text-white text-xl font-medium">Yükleniyor...</div>
          <div className="text-gray-400 text-sm mt-2">
            Veriler getiriliyor...
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {notifications.map((n) => (
        <Notification
          key={n.id}
          {...n}
          onClose={() => removeNotification(n.id)}
        />
      ))}

      <div className="min-h-screen bg-gray-900 text-white">
        {/* Header */}
        <header className="bg-gray-800 border-b border-gray-700 px-3 py-2 flex-shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <div className="w-6 h-6 bg-blue-600 rounded flex-shrink-0">
                <img
                  src="./contentLogoBeyaz.png"
                  alt="ked"
                  className="w-6 h-6 object-contain rounded"
                />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-bold text-white truncate">
                  Designtech Windchill Notifications
                </h1>
                <p className="text-xs text-gray-400">{userInfo?.fullName}</p>
              </div>
            </div>
            <button
              // onClick={onLogout}
              onClick={handleLogoutWithCleanup}
              className="bg-red-600 hover:bg-red-700 p-1.5 rounded text-xs flex-shrink-0"
              title="Çıkış Yap"
            >
              <i className="fas fa-sign-out-alt"></i>
            </button>
          </div>
        </header>
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* Dinleyici Durumu */}
          <div
            className="bg-gray-800 rounded-xl p-6 border border-gray-700 shadow-lg"
            hidden
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
              <div className="flex items-center space-x-4">
                <div
                  className={`w-4 h-4 rounded-full shadow-lg ${
                    isListening
                      ? "bg-green-500 animate-pulse shadow-green-500/50"
                      : "bg-gray-500"
                  }`}
                ></div>
                <div>
                  <h3 className="text-lg font-semibold text-white">
                    API Dinleyici
                  </h3>
                  <p className="text-gray-400 text-sm">
                    {isListening
                      ? "Aktif - API SignalR ile yeni görevler dinleniyor"
                      : "Pasif - Dinleyici kapalı"}
                  </p>
                </div>
              </div>
              <button
                onClick={startApiListener}
                disabled={isListening}
                className={`px-6 py-3 rounded-lg transition-all duration-200 flex items-center space-x-2 shadow-md ${
                  isListening
                    ? "bg-gray-600 text-gray-400 cursor-not-allowed"
                    : "bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white shadow-blue-600/25"
                }`}
              >
                <i className="fas fa-wifi"></i>
                <span>
                  {isListening ? "Dinleniyor..." : "API Dinleyiciyi Başlat"}
                </span>
              </button>
            </div>
          </div>

          {/* Kullanıcı Bilgileri */}
          <div
            className="bg-gray-800 rounded-xl p-6 border border-gray-700 shadow-lg"
            hidden
          >
            <h2 className="text-lg font-semibold mb-6 flex items-center text-white">
              <i className="fas fa-user mr-3 text-blue-400"></i>
              Kullanıcı Bilgileri
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-gray-700 rounded-lg p-4 border border-gray-600">
                <p className="text-gray-400 text-sm font-medium">Ad Soyad</p>
                <p className="text-white font-semibold mt-1">
                  {userInfo?.fullName}
                </p>
              </div>
              <div className="bg-gray-700 rounded-lg p-4 border border-gray-600">
                <p className="text-gray-400 text-sm font-medium">E-posta</p>
                <p className="text-white font-semibold mt-1">
                  {userInfo?.eMail}
                </p>
              </div>
              <div className="bg-gray-700 rounded-lg p-4 border border-gray-600">
                <p className="text-gray-400 text-sm font-medium">
                  Kullanıcı ID
                </p>
                <p className="text-white font-semibold mt-1">
                  {userInfo?.idA2A2}
                </p>
              </div>
            </div>
          </div>

          {/* Filtreler ve Arama */}
          <div className="bg-gray-800 border-b border-gray-700 p-2 flex-shrink-0">
            <div className="space-y-2">
              {/* Filtre Butonları - 2x2 Grid */}
              <div className="grid grid-cols-2 gap-1">
                {[
                  {
                    key: "all",
                    label: "Tümü",
                    count: totalCounts.totalCount,
                    color: "gray",
                  },
                  {
                    key: "unread",
                    label: "Okunmamış",
                    count: totalCounts.unreadCount,
                    color: "red",
                  },
                  {
                    key: "read",
                    label: "Okunmuş",
                    count: totalCounts.readCount,
                    color: "green",
                  },
                  {
                    key: "archived",
                    label: "Arşiv",
                    count: totalCounts.archivedCount,
                    color: "yellow",
                  },
                ].map((filter) => (
                  <button
                    key={filter.key}
                    onClick={() => setActiveFilter(filter.key as any)}
                    className={`px-2 py-1 rounded text-xs transition-all flex items-center justify-between ${
                      activeFilter === filter.key
                        ? "bg-blue-600 text-white"
                        : "bg-gray-700 text-gray-300 hover:bg-gray-600"
                    }`}
                  >
                    <span className="truncate">{filter.label}</span>
                    <span
                      className={`ml-1 px-1 rounded text-xs ${
                        filter.color === "red"
                          ? "bg-red-500"
                          : filter.color === "green"
                          ? "bg-green-500"
                          : filter.color === "yellow"
                          ? "bg-yellow-500"
                          : "bg-gray-500"
                      } text-white flex-shrink-0`}
                    >
                      {filter.count}
                    </span>
                  </button>
                ))}
              </div>

              {/* Kompakt Arama */}
              <div className="flex space-x-1" hidden>
                <div className="flex-1 relative">
                  <input
                    type="text"
                    placeholder="Ara..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    onKeyPress={handleSearchKeyPress}
                    className="w-full bg-gray-700 border-0 rounded text-xs px-2 py-1 text-white placeholder-gray-400 focus:ring-1 focus:ring-blue-500"
                  />
                  {searchTerm && (
                    <button
                      onClick={clearSearch}
                      className="absolute right-1 top-0.5 text-gray-400 hover:text-white text-xs"
                    >
                      <i className="fas fa-times"></i>
                    </button>
                  )}
                </div>
                <button
                  onClick={handleSearch}
                  className="bg-blue-600 hover:bg-blue-700 text-white px-2 py-1 rounded text-xs flex-shrink-0"
                >
                  <i className="fas fa-search"></i>
                </button>
              </div>

              {/* Toplu İşlem Butonları */}
              {selectedItems.length > 0 && activeFilter !== "archived" && (
                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-400">
                    {selectedItems.length} seçili
                  </span>
                  <div className="flex space-x-1">
                    <button
                      onClick={bulkMarkAsRead}
                      className="bg-green-600 hover:bg-green-700 text-white px-2 py-1 rounded text-xs"
                      title="Okundu işaretle"
                    >
                      <i className="fas fa-check"></i>
                    </button>
                    <button
                      onClick={bulkArchive}
                      className="bg-yellow-600 hover:bg-yellow-700 text-white px-2 py-1 rounded text-xs"
                      title="Arşivle"
                    >
                      <i className="fas fa-archive"></i>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
          {/* Görevler Listesi */}
          <div className="flex-1 overflow-hidden bg-gray-800">
            {appliedSearchTerm && (
              <div className="bg-gray-700 px-2 py-1 text-xs text-yellow-400 border-b border-gray-600">
                "{appliedSearchTerm}" için sonuçlar
              </div>
            )}
            <div className="h-full overflow-y-auto">
              {filteredItems.length === 0 ? (
                <div className="p-4 text-center">
                  <div className="mx-auto w-12 h-12 bg-gray-700 rounded-full flex items-center justify-center mb-3">
                    <i className="fas fa-inbox text-lg text-gray-500"></i>
                  </div>
                  <h3 className="text-sm font-medium text-gray-300 mb-1">
                    {appliedSearchTerm
                      ? "Sonuç bulunamadı"
                      : activeFilter === "archived"
                      ? "Arşiv boş"
                      : activeFilter === "unread"
                      ? "Okunmamış görev yok"
                      : activeFilter === "read"
                      ? "Okunmuş görev yok"
                      : "Görev yok"}
                  </h3>
                  <p className="text-xs text-gray-400 mb-3">
                    {appliedSearchTerm
                      ? `"${appliedSearchTerm}" için sonuç bulunamadı`
                      : "Bu filtrede görev bulunmuyor"}
                  </p>
                  {appliedSearchTerm && (
                    <button
                      onClick={clearSearch}
                      className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded text-xs"
                    >
                      Aramayı temizle
                    </button>
                  )}
                </div>
              ) : (
                <div className="divide-y divide-gray-700">
                  {filteredItems.map((item, index) => (
                    <div
                      key={`${item.idA2A2}-${index}`}
                      className={`p-3 hover:bg-gray-750 transition-all ${
                        selectedItems.includes(Number(item.idA2A2))
                          ? "bg-gray-750 border-l-2 border-blue-500"
                          : ""
                      }`}
                    >
                      <div className="flex items-start space-x-2">
                        {activeFilter !== "archived" && (
                          <input
                            type="checkbox"
                            checked={selectedItems.includes(
                              Number(item.idA2A2)
                            )}
                            onChange={() => toggleItemSelection(item.idA2A2)}
                            className="mt-1 w-3 h-3 text-blue-600 bg-gray-700 border-gray-600 rounded focus:ring-blue-500 flex-shrink-0"
                          />
                        )}

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between mb-2">
                            <h3 className="text-sm font-semibold text-white leading-tight pr-2">
                              {item.name}
                            </h3>
                            <div className="flex items-center space-x-1 flex-shrink-0">
                              <span
                                className={`px-2 py-1 rounded text-xs font-medium ${
                                  item.isRead && !item.isArchived
                                    ? "bg-green-600 text-white"
                                    : !item.isRead && !item.isArchived
                                    ? "bg-red-600 text-white"
                                    : item.isArchived
                                    ? "bg-yellow-600 text-white"
                                    : "bg-gray-600 text-white"
                                }`}
                              >
                                {item.isArchived
                                  ? "Arşiv"
                                  : item.isRead
                                  ? "Okundu"
                                  : "Okunmadı"}
                              </span>
                            </div>
                          </div>

                          <p className="text-xs text-gray-300 mb-2 leading-relaxed line-clamp-2">
                            {item.instructions}
                          </p>

                          <div className="flex items-center justify-between text-xs text-gray-400 mb-2">
                            <div className="flex items-center space-x-2">
                              <span className="flex items-center">
                                <i className="fas fa-calendar-alt mr-1 text-blue-400"></i>
                                {new Date(item.createdAt).toLocaleDateString(
                                  "tr-TR",
                                  {
                                    day: "2-digit",
                                    month: "2-digit",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  }
                                )}
                              </span>
                              <span className="flex items-center">
                                <i className="fas fa-hashtag mr-1 text-blue-400"></i>
                                {item.idA2A2}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between">
                            <button
                              onClick={() => {
                                window.electronAPI.openExternal(
                                  item.documentURL
                                );
                              }}
                              className="bg-indigo-600 hover:bg-indigo-700 text-white px-2 py-1 rounded text-xs flex items-center space-x-1"
                              title="Windchill'de aç"
                            >
                              <i className="fas fa-external-link-alt"></i>
                              <span>Windchill</span>
                            </button>

                            {activeFilter === "archived" ? (
                              <button
                                onClick={() => restoreFromArchive(item.idA2A2)}
                                className="bg-blue-600 hover:bg-blue-700 text-white p-1.5 rounded text-xs"
                                title="Arşivden çıkar"
                              >
                                <i className="fas fa-undo"></i>
                              </button>
                            ) : (
                              <div className="flex items-center space-x-1">
                                {!item.isRead && (
                                  <button
                                    onClick={() => markAsRead(item.idA2A2)}
                                    className="bg-green-600 hover:bg-green-700 text-white p-1.5 rounded text-xs"
                                    title="Okundu işaretle"
                                  >
                                    <i className="fas fa-check"></i>
                                  </button>
                                )}
                                <button
                                  onClick={() => archiveItem(item.idA2A2)}
                                  className="bg-yellow-600 hover:bg-yellow-700 text-white p-1.5 rounded text-xs"
                                  title="Arşivle"
                                >
                                  <i className="fas fa-archive"></i>
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {/* Sayfalandırma */}
            {renderPagination()}
          </div>
        </main>
      </div>
    </>
  );
};

export default Dashboard;

// import React, { useState, useEffect, useRef, useMemo } from "react";
// import Notification from "./Notification";
// import { useNotification } from "../hooks/useNotification";
// import { useUser } from "../components/Context/UserContext";
// import { WorkItem } from "../backend/Models/WorkItem";
// import ApiConfig from "../config/apiConfig";
// import * as signalR from "@microsoft/signalr";

// interface UserInfo {
//   fullName?: string;
//   eMail?: string;
//   idA2A2?: string;
// }

// interface PaginatedResult {
//   data: WorkItem[];
//   totalCount: number;
//   page: number;
//   pageSize: number;
//   totalPages: number;
//   hasNextPage: boolean;
//   hasPreviousPage: boolean;
// }

// interface DashboardProps {
//   onLogout: () => void;
// }

// const Dashboard: React.FC<DashboardProps> = ({ onLogout }) => {
//   const { user } = useUser();
//   const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
//   const [paginatedData, setPaginatedData] = useState<PaginatedResult | null>(
//     null
//   );
//   const [loading, setLoading] = useState(true);
//   const [isListening, setIsListening] = useState(false);
//   const [activeFilter, setActiveFilter] = useState<
//     "all" | "unread" | "read" | "archived"
//   >("all");
//   const [searchTerm, setSearchTerm] = useState("");
//   const [appliedSearchTerm, setAppliedSearchTerm] = useState(""); // Gerçekte uygulanan arama terimi
//   const [selectedItems, setSelectedItems] = useState<number[]>([]);
//   const [currentPage, setCurrentPage] = useState(1);
//   const [pageSize] = useState(5);
//   const [totalCounts, setTotalCounts] = useState({
//     unreadCount: 0,
//     readCount: 0,
//     archivedCount: 0,
//     totalCount: 0,
//   });

//   /* ---------- REFS ---------- */
//   const listenerStartedRef = useRef(false);
//   const refreshTimeoutRef = useRef<NodeJS.Timeout | null>(null);
//   const lastIdsRef = useRef<Set<string>>(new Set());
//   const userInfoRef = useRef<UserInfo | null>(null);

//   /* ---------- SIGNALR CONNECTION ---------- */
//   const [connection, setConnection] = useState<signalR.HubConnection | null>(
//     null
//   );

//   const [isApiConfigLoaded, setIsApiConfigLoaded] = useState(false);

//   /* ---------- API CONFIG INITIALIZATION ---------- */
//   useEffect(() => {
//     const initializeApiConfig = async () => {
//       try {
//         console.log("🔧 Initializing API Config...");
//         await ApiConfig.loadFromConfig();
//         const baseUrl = ApiConfig.getBaseUrl();
//         console.log("✅ API Config loaded, base URL:", baseUrl);
//         setIsApiConfigLoaded(true);
//       } catch (error) {
//         console.error("❌ API Config initialization failed:", error);
//         // Fallback olarak işaretli
//         setIsApiConfigLoaded(true);
//       }
//     };

//     initializeApiConfig();
//   }, []);

//   useEffect(() => {
//     userInfoRef.current = userInfo;
//   }, [userInfo]);

//   /* ---------- NOTIFICATION HOOK ---------- */
//   const {
//     notifications,
//     removeNotification,
//     showSuccess,
//     showError,
//     showInfo,
//     sendWindowsNotification,
//   } = useNotification();

//   /* ---------- MEMO: FİLTRELİ LİSTE ---------- */
//   const filteredItems = useMemo(() => {
//     return paginatedData?.data || [];
//   }, [paginatedData]);

//   /* ---------- API CALLS ---------- */
//   const loadUserData = async (
//     showInitialNotif = false,
//     page = currentPage,
//     resetPage = false
//   ) => {
//     try {
//       console.log(
//         "loadUserData called with page:",
//         page,
//         "resetPage:",
//         resetPage
//       );
//       setLoading(true);

//       if (!user?.username) {
//         await showError("Hata", "Kullanıcı bilgisi bulunamadı");
//         return;
//       }

//       // ✅ API Config'in yüklenmesini bekle
//       if (!isApiConfigLoaded) {
//         console.log("⏳ Waiting for API config to load...");
//         await ApiConfig.ensureConfigLoaded();
//         setIsApiConfigLoaded(true);
//       }

//       const info: UserInfo = {
//         fullName: user.displayName,
//         eMail: user.email,
//         idA2A2: user.idA2A2.toString(),
//       };

//       const targetPage = resetPage ? 1 : page;
//       if (resetPage) {
//         console.log("Resetting page to 1");
//         setCurrentPage(1);
//       }

//       const token = localStorage.getItem("authToken");
//       const searchParam = appliedSearchTerm.trim()
//         ? `&search=${encodeURIComponent(appliedSearchTerm)}`
//         : "";

//       // ✅ API URL'i doğru şekilde oluştur
//       const apiUrl = ApiConfig.getApiUrl(
//         `api/workitem/read-data/${user.idA2A2}?filter=${activeFilter}&page=${targetPage}&pageSize=${pageSize}${searchParam}`
//       );

//       console.log("🔗 API call URL:", apiUrl);
//       console.log("🔗 Base URL:", ApiConfig.getBaseUrl());

//       const workItemsResponse = await fetch(apiUrl, {
//         method: "GET",
//         headers: {
//           Authorization: `Bearer ${token}`,
//           "Content-Type": "application/json",
//         },
//       });

//       if (workItemsResponse.ok) {
//         const workItemsResult = await workItemsResponse.json();
//         console.log("API response:", workItemsResult);

//         if (workItemsResult.success && workItemsResult.data) {
//           setPaginatedData(workItemsResult.data);
//           console.log("Pagination data set:", workItemsResult.data);

//           if (showInitialNotif && workItemsResult.data.data) {
//             const unreadTasks = workItemsResult.data.data.filter(
//               (task: WorkItem) => !task.isRead && !task.isArchived
//             );
//             if (unreadTasks.length > 0) {
//               await showInfo(
//                 "PTC Windchill - Mevcut Görevler",
//                 `${unreadTasks.length} okunmamış göreviniz var.`,
//                 true
//               );
//             }
//           }
//         }
//       } else {
//         console.error("API response not ok:", workItemsResponse.status);
//         console.error("Response text:", await workItemsResponse.text());
//       }

//       await loadTotalCounts();
//       setUserInfo(info);
//     } catch (error: unknown) {
//       const err = error as Error;
//       console.error("loadUserData error:", err);
//       await showError(
//         "Hata",
//         `Kullanıcı verileri yüklenemedi: ${err.message || err}`
//       );
//     } finally {
//       setLoading(false);
//     }
//   };

//   const loadTotalCounts = async () => {
//     try {
//       // ✅ API Config'in yüklenmesini garanti et
//       await ApiConfig.ensureConfigLoaded();

//       const token = localStorage.getItem("authToken");
//       const filters = ["unread", "read", "archived", "all"];
//       const counts = {
//         unreadCount: 0,
//         readCount: 0,
//         archivedCount: 0,
//         totalCount: 0,
//       };

//       for (const filter of filters) {
//         // ✅ ApiConfig kullanarak URL oluştur
//         const apiUrl = ApiConfig.getApiUrl(
//           `api/workitem/read-data/${user?.idA2A2}?filter=${filter}&page=1&pageSize=1`
//         );

//         console.log(`🔗 Total counts API URL (${filter}):`, apiUrl);

//         const response = await fetch(apiUrl, {
//           method: "GET",
//           headers: {
//             Authorization: `Bearer ${token}`,
//             "Content-Type": "application/json",
//           },
//         });

//         if (response.ok) {
//           const result = await response.json();
//           if (result.success && result.data) {
//             switch (filter) {
//               case "unread":
//                 counts.unreadCount = result.data.totalCount;
//                 break;
//               case "read":
//                 counts.readCount = result.data.totalCount;
//                 break;
//               case "archived":
//                 counts.archivedCount = result.data.totalCount;
//                 break;
//               case "all":
//                 counts.totalCount = result.data.totalCount;
//                 break;
//             }
//           }
//         } else {
//           console.error(`Total counts API error (${filter}):`, response.status);
//         }
//       }

//       setTotalCounts(counts);
//     } catch (error) {
//       console.error("Toplam sayılar yüklenirken hata:", error);
//     }
//   };

//   /* ---------- SEARCH FUNCTIONS ---------- */
//   const handleSearch = () => {
//     setAppliedSearchTerm(searchTerm);
//     setCurrentPage(1);
//   };

//   const handleSearchKeyPress = (e: React.KeyboardEvent) => {
//     if (e.key === "Enter") {
//       handleSearch();
//     }
//   };

//   const clearSearch = () => {
//     setSearchTerm("");
//     setAppliedSearchTerm("");
//     setCurrentPage(1);
//   };

//   /* ---------- API SIGNALR LISTENER ---------- */
//   const startApiListener = async () => {
//     try {
//       if (listenerStartedRef.current) return;

//       // ✅ API Config'in yüklenmesini garanti et
//       await ApiConfig.ensureConfigLoaded();

//       const token = localStorage.getItem("authToken");

//       // ✅ ApiConfig kullanarak URL oluştur
//       const startApiUrl = ApiConfig.getApiUrl(
//         `api/workitem/start-listener/${user?.idA2A2}`
//       );
//       const hubUrl = ApiConfig.getApiUrl("hubs/notification");

//       console.log("🔗 Start listener URL:", startApiUrl);
//       console.log("🔗 SignalR hub URL:", hubUrl);

//       const startResponse = await fetch(startApiUrl, {
//         method: "POST",
//         headers: {
//           Authorization: `Bearer ${token}`,
//           "Content-Type": "application/json",
//         },
//       });

//       if (!startResponse.ok) {
//         throw new Error("API listener başlatılamadı");
//       }

//       const newConnection = new signalR.HubConnectionBuilder()
//         .withUrl(hubUrl, {
//           withCredentials: true,
//           accessTokenFactory: () => token || "",
//         })
//         .build();

//       newConnection.on("ReceiveNotification", (notification) => {
//         console.log("API SignalR notification received:", notification);

//         const notificationId = `${notification.id}-${Date.now()}`;
//         if (lastIdsRef.current.has(notificationId)) return;
//         lastIdsRef.current.add(notificationId);
//         if (lastIdsRef.current.size > 50) {
//           const [f] = lastIdsRef.current;
//           lastIdsRef.current.delete(f);
//         }

//         const title =
//           notification.title ||
//           `PTC Windchill - Görev #${notification.data?.[0]?.IdA2A2}`;
//         const msg = notification.message || "Yeni görev atandı";

//         sendWindowsNotification(title, msg);

//         if (userInfoRef.current?.idA2A2) {
//           clearTimeout(refreshTimeoutRef.current as NodeJS.Timeout);
//           refreshTimeoutRef.current = setTimeout(
//             () => loadUserData(false, currentPage),
//             2000
//           );
//         }
//       });

//       await newConnection.start();
//       setConnection(newConnection);
//       listenerStartedRef.current = true;
//       setIsListening(true);
//       showSuccess("API Dinleyici", "API SignalR dinleyicisi aktif.");
//     } catch (error) {
//       console.error("API SignalR connection error:", error);
//       showError("Hata", "API SignalR bağlantısı kurulamadı");
//     }
//   };

//   /* ---------- MOUNT / UNMOUNT ---------- */
//   useEffect(() => {
//     return () => {
//       if (connection) {
//         connection.stop();
//       }
//     };
//   }, [connection]);

//   useEffect(() => {
//     return () => {
//       if (refreshTimeoutRef.current) {
//         clearTimeout(refreshTimeoutRef.current);
//       }
//     };
//   }, []);

//   useEffect(() => {
//     if (user?.username && isApiConfigLoaded) {
//       loadUserData(true, 1, true);
//       const t = setTimeout(() => startApiListener(), 3000);
//       return () => clearTimeout(t);
//     }
//   }, [user?.username, isApiConfigLoaded]); // ✅ isApiConfigLoaded dependency eklendi

//   useEffect(() => {
//     if (user?.username && isApiConfigLoaded) {
//       loadUserData(false, 1, true);
//     }
//   }, [activeFilter, appliedSearchTerm, isApiConfigLoaded]); // ✅ isApiConfigLoaded dependency eklendi

//   useEffect(() => {
//     if (user?.username && isApiConfigLoaded) {
//       console.log("currentPage useEffect triggered with page:", currentPage);
//       loadUserData(false, currentPage);
//     }
//   }, [currentPage, isApiConfigLoaded]); // ✅ isApiConfigLoaded dependency eklendi

//   const markAsRead = async (idA2A2: number) => {
//     try {
//       await ApiConfig.ensureConfigLoaded(); // ✅ Config garantisi

//       const token = localStorage.getItem("authToken");
//       const apiUrl = ApiConfig.getApiUrl(`api/workitem/update-task/${idA2A2}`);

//       console.log("🔗 Mark as read URL:", apiUrl);

//       const response = await fetch(apiUrl, {
//         method: "PUT",
//         headers: {
//           Authorization: `Bearer ${token}`,
//           "Content-Type": "application/json",
//         },
//         body: JSON.stringify({ action: "read" }),
//       });

//       const result = await response.json();

//       if (result.success) {
//         await showSuccess("Başarılı", "Görev okundu olarak işaretlendi");
//         await loadTotalCounts();

//         if (activeFilter === "unread" && filteredItems.length === 1) {
//           setActiveFilter("all");
//           setCurrentPage(1);
//         } else {
//           await loadUserData(false, currentPage);
//         }
//       } else {
//         await showError("Hata", `Görev güncellenemedi: ${result.message}`);
//       }
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Görev güncellenemedi: ${err.message}`);
//     }
//   };

//   const archiveItem = async (idA2A2: number) => {
//     try {
//       await ApiConfig.ensureConfigLoaded();
//       const token = localStorage.getItem("authToken");
//       const response = await fetch(
//         ApiConfig.getApiUrl(`api/workitem/update-task/${idA2A2}`),
//         {
//           method: "PUT",
//           headers: {
//             Authorization: `Bearer ${token}`,
//             "Content-Type": "application/json",
//           },
//           body: JSON.stringify({ action: "archive" }),
//         }
//       );

//       const result = await response.json();

//       if (result.success) {
//         await showSuccess("Başarılı", "Görev arşivlendi");

//         // Önce sayıları güncelle
//         await loadTotalCounts();

//         // Eğer mevcut filtrede son görevse, "tümü" filtresine geç
//         if (filteredItems.length === 1 && activeFilter !== "all") {
//           setActiveFilter("all");
//           setCurrentPage(1);
//         } else {
//           // Normal veri yenileme
//           await loadUserData(false, currentPage);
//         }
//       } else {
//         await showError("Hata", `Görev güncellenemedi: ${result.message}`);
//       }
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Görev güncellenemedi: ${err.message}`);
//     }
//   };

//   const restoreFromArchive = async (idA2A2: number) => {
//     try {
//       await ApiConfig.ensureConfigLoaded();
//       const token = localStorage.getItem("authToken");
//       const response = await fetch(
//         ApiConfig.getApiUrl(`api/workitem/update-task/${idA2A2}`),
//         {
//           method: "PUT",
//           headers: {
//             Authorization: `Bearer ${token}`,
//             "Content-Type": "application/json",
//           },
//           body: JSON.stringify({ action: "unarchive" }),
//         }
//       );

//       const result = await response.json();

//       if (result.success) {
//         await showSuccess("Başarılı", "Görev arşivden çıkarıldı");
//         loadUserData(false, currentPage);
//       } else {
//         await showError("Hata", `Görev güncellenemedi: ${result.message}`);
//       }
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Görev güncellenemedi: ${err.message}`);
//     }
//   };

//   const toggleItemSelection = (idA2A2: number) => {
//     setSelectedItems((prev) =>
//       prev.includes(Number(idA2A2))
//         ? prev.filter((itemId) => itemId !== Number(idA2A2))
//         : [...prev, Number(idA2A2)]
//     );
//   };

//   const bulkMarkAsRead = async () => {
//     try {
//       await ApiConfig.ensureConfigLoaded();
//       const token = localStorage.getItem("authToken");
//       await Promise.all(
//         selectedItems.map((itemId) =>
//           fetch(ApiConfig.getApiUrl(`api/workitem/update-task/${itemId}`), {
//             method: "PUT",
//             headers: {
//               Authorization: `Bearer ${token}`,
//               "Content-Type": "application/json",
//             },
//             body: JSON.stringify({ action: "read" }),
//           })
//         )
//       );

//       setSelectedItems([]);
//       await showSuccess(
//         "Başarılı",
//         `${selectedItems.length} görev okundu olarak işaretlendi`
//       );

//       // Önce sayıları güncelle
//       await loadTotalCounts();

//       // Eğer "okunmamış" filtresindeyse ve tüm görevler işaretlendiyse, "tümü" filtresine geç
//       if (
//         activeFilter === "unread" &&
//         selectedItems.length === filteredItems.length
//       ) {
//         setActiveFilter("all");
//         setCurrentPage(1);
//       } else {
//         // Normal veri yenileme
//         await loadUserData(false, currentPage);
//       }
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Toplu işlem hatası: ${err.message}`);
//     }
//   };

//   const bulkArchive = async () => {
//     try {
//       await ApiConfig.ensureConfigLoaded();
//       const token = localStorage.getItem("authToken");
//       await Promise.all(
//         selectedItems.map((itemId) =>
//           fetch(ApiConfig.getApiUrl(`api/workitem/update-task/${itemId}`), {
//             method: "PUT",
//             headers: {
//               Authorization: `Bearer ${token}`,
//               "Content-Type": "application/json",
//             },
//             body: JSON.stringify({ action: "archive" }),
//           })
//         )
//       );

//       setSelectedItems([]);
//       await showSuccess("Başarılı", `${selectedItems.length} görev arşivlendi`);

//       // Önce sayıları güncelle
//       await loadTotalCounts();

//       // Eğer mevcut filtrede tüm görevler arşivlendiyse, "tümü" filtresine geç
//       if (
//         selectedItems.length === filteredItems.length &&
//         activeFilter !== "all"
//       ) {
//         setActiveFilter("all");
//         setCurrentPage(1);
//       } else {
//         // Normal veri yenileme
//         await loadUserData(false, currentPage);
//       }
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Toplu işlem hatası: ${err.message}`);
//     }
//   };

//   const handlePageChange = (newPage: number) => {
//     console.log("handlePageChange called with:", newPage); // Debug
//     console.log("Current page:", currentPage); // Debug
//     console.log("Total pages:", paginatedData?.totalPages); // Debug

//     if (
//       newPage >= 1 &&
//       newPage <= (paginatedData?.totalPages || 1) &&
//       newPage !== currentPage
//     ) {
//       console.log("Page change accepted, setting to:", newPage); // Debug
//       setCurrentPage(newPage);
//       setSelectedItems([]);

//       // Sayfayı yukarıya kaydır
//       window.scrollTo({ top: 0, behavior: "smooth" });
//     } else {
//       console.log("Page change rejected"); // Debug
//     }
//   };

//   // İyileştirilmiş Pagination komponenti
//   const renderPagination = () => {
//     if (!paginatedData || paginatedData.totalPages <= 1) return null;

//     const { page, totalPages, hasPreviousPage, hasNextPage } = paginatedData;

//     console.log(
//       "Pagination render - Current page:",
//       page,
//       "Total pages:",
//       totalPages
//     ); // Debug için

//     return (
//       <div className="bg-gray-800 border-t border-gray-700">
//         {/* Mobil pagination */}
//         <div className="flex items-center justify-between px-4 py-3 sm:hidden">
//           <div className="flex flex-1 justify-between">
//             <button
//               onClick={(e) => {
//                 e.preventDefault();
//                 console.log("Mobile previous clicked, going to:", page - 1); // Debug
//                 handlePageChange(page - 1);
//               }}
//               disabled={!hasPreviousPage}
//               className={`relative inline-flex items-center px-4 py-2 text-sm font-medium rounded-md ${
//                 hasPreviousPage
//                   ? "bg-gray-700 text-gray-300 hover:bg-gray-600 active:bg-gray-500"
//                   : "bg-gray-800 text-gray-500 cursor-not-allowed"
//               } transition-colors duration-200`}
//             >
//               <i className="fas fa-chevron-left mr-2"></i>
//               Önceki
//             </button>
//             <span className="relative inline-flex items-center px-4 py-2 text-sm font-medium text-gray-400">
//               {page} / {totalPages}
//             </span>
//             <button
//               onClick={(e) => {
//                 e.preventDefault();
//                 console.log("Mobile next clicked, going to:", page + 1); // Debug
//                 handlePageChange(page + 1);
//               }}
//               disabled={!hasNextPage}
//               className={`relative inline-flex items-center px-4 py-2 text-sm font-medium rounded-md ${
//                 hasNextPage
//                   ? "bg-gray-700 text-gray-300 hover:bg-gray-600 active:bg-gray-500"
//                   : "bg-gray-800 text-gray-500 cursor-not-allowed"
//               } transition-colors duration-200`}
//             >
//               Sonraki
//               <i className="fas fa-chevron-right ml-2"></i>
//             </button>
//           </div>
//         </div>

//         {/* Desktop pagination */}
//         <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between px-6 py-4">
//           <div>
//             <p className="text-sm text-gray-400">
//               <span className="font-medium">{(page - 1) * pageSize + 1}</span>
//               {" - "}
//               <span className="font-medium">
//                 {Math.min(page * pageSize, paginatedData.totalCount)}
//               </span>{" "}
//               toplam{" "}
//               <span className="font-medium">{paginatedData.totalCount}</span>{" "}
//               sonuçtan
//             </p>
//           </div>

//           <div>
//             <nav
//               className="isolate inline-flex -space-x-px rounded-md shadow-sm"
//               aria-label="Pagination"
//             >
//               {/* İlk sayfa butonu - her zaman göster eğer 1. sayfada değilsek */}
//               {page > 1 && (
//                 <button
//                   onClick={(e) => {
//                     e.preventDefault();
//                     e.stopPropagation();
//                     console.log("First page clicked, going to: 1"); // Debug
//                     handlePageChange(1);
//                   }}
//                   className="relative inline-flex items-center rounded-l-md px-3 py-2 text-sm font-semibold text-gray-300 bg-gray-700 hover:bg-gray-600 focus:z-20 focus:outline-offset-0 transition-colors duration-200"
//                   title="İlk sayfa"
//                 >
//                   <span className="flex items-center">
//                     <i className="fas fa-angle-double-left mr-1"></i>
//                     <span>1</span>
//                   </span>
//                 </button>
//               )}

//               {/* Önceki sayfa butonu */}
//               <button
//                 onClick={(e) => {
//                   e.preventDefault();
//                   e.stopPropagation();
//                   console.log("Previous clicked, going to:", page - 1); // Debug
//                   handlePageChange(page - 1);
//                 }}
//                 disabled={!hasPreviousPage}
//                 className={`relative inline-flex items-center px-3 py-2 text-sm font-semibold transition-colors duration-200 ${
//                   page === 1 ? "rounded-l-md" : ""
//                 } ${
//                   hasPreviousPage
//                     ? "text-gray-300 bg-gray-700 hover:bg-gray-600 focus:z-20"
//                     : "text-gray-500 bg-gray-800 cursor-not-allowed"
//                 }`}
//                 title="Önceki sayfa"
//               >
//                 <span className="flex items-center">
//                   <i className="fas fa-chevron-left"></i>
//                   <span className="ml-1 hidden sm:inline">Önceki</span>
//                 </span>
//               </button>

//               {/* Sayfa numaraları - basitleştirilmiş */}
//               {(() => {
//                 const pages = [];
//                 const maxVisiblePages = 5;
//                 let startPage, endPage;

//                 if (totalPages <= maxVisiblePages) {
//                   // Eğer toplam sayfa sayısı 5'ten azsa, hepsini göster
//                   startPage = 1;
//                   endPage = totalPages;
//                 } else {
//                   // Aksi takdirde, mevcut sayfa etrafında 5 sayfa göster
//                   const halfVisible = Math.floor(maxVisiblePages / 2);
//                   startPage = Math.max(1, page - halfVisible);
//                   endPage = Math.min(
//                     totalPages,
//                     startPage + maxVisiblePages - 1
//                   );

//                   // Sağ tarafa yeterli sayfa yoksa sol tarafı genişlet
//                   if (endPage - startPage < maxVisiblePages - 1) {
//                     startPage = Math.max(1, endPage - maxVisiblePages + 1);
//                   }
//                 }

//                 // Sayfa butonlarını oluştur
//                 for (let i = startPage; i <= endPage; i++) {
//                   pages.push(
//                     <button
//                       key={i}
//                       onClick={(e) => {
//                         e.preventDefault();
//                         e.stopPropagation();
//                         console.log("Page number clicked:", i); // Debug
//                         handlePageChange(i);
//                       }}
//                       className={`relative inline-flex items-center px-4 py-2 text-sm font-semibold transition-colors duration-200 focus:z-20 ${
//                         i === page
//                           ? "z-10 bg-blue-600 text-white focus:outline-offset-0 shadow-lg"
//                           : "text-gray-300 bg-gray-700 hover:bg-gray-600"
//                       }`}
//                       title={`Sayfa ${i}`}
//                     >
//                       {i}
//                     </button>
//                   );
//                 }

//                 return pages;
//               })()}

//               {/* Sonraki sayfa butonu */}
//               <button
//                 onClick={(e) => {
//                   e.preventDefault();
//                   e.stopPropagation();
//                   console.log("Next clicked, going to:", page + 1); // Debug
//                   handlePageChange(page + 1);
//                 }}
//                 disabled={!hasNextPage}
//                 className={`relative inline-flex items-center px-3 py-2 text-sm font-semibold transition-colors duration-200 ${
//                   page === totalPages ? "rounded-r-md" : ""
//                 } ${
//                   hasNextPage
//                     ? "text-gray-300 bg-gray-700 hover:bg-gray-600 focus:z-20"
//                     : "text-gray-500 bg-gray-800 cursor-not-allowed"
//                 }`}
//                 title="Sonraki sayfa"
//               >
//                 <span className="flex items-center">
//                   <span className="mr-1 hidden sm:inline">Sonraki</span>
//                   <i className="fas fa-chevron-right"></i>
//                 </span>
//               </button>

//               {/* Son sayfa butonu - her zaman göster eğer son sayfada değilsek */}
//               {page < totalPages && (
//                 <button
//                   onClick={(e) => {
//                     e.preventDefault();
//                     e.stopPropagation();
//                     console.log("Last page clicked, going to:", totalPages); // Debug
//                     handlePageChange(totalPages);
//                   }}
//                   className="relative inline-flex items-center rounded-r-md px-3 py-2 text-sm font-semibold text-gray-300 bg-gray-700 hover:bg-gray-600 focus:z-20 focus:outline-offset-0 transition-colors duration-200"
//                   title="Son sayfa"
//                 >
//                   <span className="flex items-center">
//                     <span>{totalPages}</span>
//                     <i className="fas fa-angle-double-right ml-1"></i>
//                   </span>
//                 </button>
//               )}
//             </nav>
//           </div>
//         </div>
//       </div>
//     );
//   };

//   if (loading) {
//     return (
//       <div className="min-h-screen bg-gray-900 flex items-center justify-center">
//         <div className="text-center">
//           <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-500 border-t-transparent mx-auto mb-4"></div>
//           <div className="text-white text-xl font-medium">Yükleniyor...</div>
//           <div className="text-gray-400 text-sm mt-2">
//             Veriler getiriliyor...
//           </div>
//         </div>
//       </div>
//     );
//   }

//   return (
//     <>
//       {notifications.map((n) => (
//         <Notification
//           key={n.id}
//           {...n}
//           onClose={() => removeNotification(n.id)}
//         />
//       ))}

//       <div className="min-h-screen bg-gray-900 text-white">
//         {/* Header */}
//         <header className="bg-gray-800 shadow-lg border-b border-gray-700">
//           <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
//             <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
//               <div className="flex items-center space-x-3">
//                 <div className="w-10 h-10 bg-gradient-to-r from-blue-600 to-blue-700 rounded-lg flex items-center justify-center shadow-lg">
//                   <img
//                     src="./ked.jpg"
//                     alt="ked"
//                     className="w-20 h-20 object-contain"
//                   />
//                 </div>
//                 <div>
//                   <h1 className="text-xl sm:text-2xl font-bold text-white">
//                     PTC Windchill Notification System
//                   </h1>
//                   <p className="text-gray-400 text-sm">Görev Yönetim Sistemi</p>
//                 </div>
//               </div>

//               <div className="flex items-center space-x-4">
//                 <div className="text-right hidden sm:block">
//                   <p className="text-white font-medium">{userInfo?.fullName}</p>
//                   <p className="text-gray-400 text-sm">{userInfo?.eMail}</p>
//                 </div>
//                 <button
//                   onClick={onLogout}
//                   className="bg-red-600 hover:bg-red-700 active:bg-red-800 px-4 py-2 rounded-lg transition-colors duration-200 flex items-center space-x-2 shadow-md"
//                 >
//                   <i className="fas fa-sign-out-alt"></i>
//                   <span className="hidden sm:inline">Çıkış Yap</span>
//                 </button>
//               </div>
//             </div>
//           </div>
//         </header>

//         <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
//           {/* Dinleyici Durumu */}
//           <div
//             className="bg-gray-800 rounded-xl p-6 border border-gray-700 shadow-lg"
//             hidden
//           >
//             <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0">
//               <div className="flex items-center space-x-4">
//                 <div
//                   className={`w-4 h-4 rounded-full shadow-lg ${
//                     isListening
//                       ? "bg-green-500 animate-pulse shadow-green-500/50"
//                       : "bg-gray-500"
//                   }`}
//                 ></div>
//                 <div>
//                   <h3 className="text-lg font-semibold text-white">
//                     API Dinleyici
//                   </h3>
//                   <p className="text-gray-400 text-sm">
//                     {isListening
//                       ? "Aktif - API SignalR ile yeni görevler dinleniyor"
//                       : "Pasif - Dinleyici kapalı"}
//                   </p>
//                 </div>
//               </div>
//               <button
//                 onClick={startApiListener}
//                 disabled={isListening}
//                 className={`px-6 py-3 rounded-lg transition-all duration-200 flex items-center space-x-2 shadow-md ${
//                   isListening
//                     ? "bg-gray-600 text-gray-400 cursor-not-allowed"
//                     : "bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white shadow-blue-600/25"
//                 }`}
//               >
//                 <i className="fas fa-wifi"></i>
//                 <span>
//                   {isListening ? "Dinleniyor..." : "API Dinleyiciyi Başlat"}
//                 </span>
//               </button>
//             </div>
//           </div>

//           {/* Kullanıcı Bilgileri */}
//           <div
//             className="bg-gray-800 rounded-xl p-6 border border-gray-700 shadow-lg"
//             hidden
//           >
//             <h2 className="text-lg font-semibold mb-6 flex items-center text-white">
//               <i className="fas fa-user mr-3 text-blue-400"></i>
//               Kullanıcı Bilgileri
//             </h2>
//             <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
//               <div className="bg-gray-700 rounded-lg p-4 border border-gray-600">
//                 <p className="text-gray-400 text-sm font-medium">Ad Soyad</p>
//                 <p className="text-white font-semibold mt-1">
//                   {userInfo?.fullName}
//                 </p>
//               </div>
//               <div className="bg-gray-700 rounded-lg p-4 border border-gray-600">
//                 <p className="text-gray-400 text-sm font-medium">E-posta</p>
//                 <p className="text-white font-semibold mt-1">
//                   {userInfo?.eMail}
//                 </p>
//               </div>
//               <div className="bg-gray-700 rounded-lg p-4 border border-gray-600">
//                 <p className="text-gray-400 text-sm font-medium">
//                   Kullanıcı ID
//                 </p>
//                 <p className="text-white font-semibold mt-1">
//                   {userInfo?.idA2A2}
//                 </p>
//               </div>
//             </div>
//           </div>

//           {/* Filtreler ve Arama */}
//           <div className="bg-gray-800 rounded-xl p-6 border border-gray-700 shadow-lg">
//             <div className="space-y-4">
//               {/* Filtre Butonları */}
//               <div className="flex flex-wrap gap-3">
//                 {[
//                   {
//                     key: "all",
//                     label: "Tümü",
//                     count: totalCounts.totalCount,
//                     color: "gray",
//                   },
//                   {
//                     key: "unread",
//                     label: "Okunmamış",
//                     count: totalCounts.unreadCount,
//                     color: "red",
//                   },
//                   {
//                     key: "read",
//                     label: "Okunmuş",
//                     count: totalCounts.readCount,
//                     color: "green",
//                   },
//                   {
//                     key: "archived",
//                     label: "Arşiv",
//                     count: totalCounts.archivedCount,
//                     color: "yellow",
//                   },
//                 ].map((filter) => (
//                   <button
//                     key={filter.key}
//                     onClick={() => setActiveFilter(filter.key as any)}
//                     className={`px-4 py-2 rounded-lg transition-all duration-200 flex items-center space-x-2 shadow-md ${
//                       activeFilter === filter.key
//                         ? "bg-blue-600 text-white shadow-blue-600/25"
//                         : "bg-gray-700 text-gray-300 hover:bg-gray-600 border border-gray-600"
//                     }`}
//                   >
//                     <span>{filter.label}</span>
//                     <span
//                       className={`px-2 py-1 rounded-full text-xs font-medium ${
//                         filter.color === "red"
//                           ? "bg-red-600 text-white"
//                           : filter.color === "green"
//                           ? "bg-green-600 text-white"
//                           : filter.color === "yellow"
//                           ? "bg-yellow-600 text-white"
//                           : "bg-gray-600 text-white"
//                       }`}
//                     >
//                       {filter.count}
//                     </span>
//                   </button>
//                 ))}
//               </div>

//               {/* Arama ve Toplu İşlemler */}
//               <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-4 sm:space-y-0 sm:space-x-4">
//                 <div className="flex flex-1 max-w-md space-x-2">
//                   <div className="relative flex-1">
//                     <i className="fas fa-search absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
//                     <input
//                       type="text"
//                       placeholder="Görev ara..."
//                       value={searchTerm}
//                       onChange={(e) => setSearchTerm(e.target.value)}
//                       onKeyPress={handleSearchKeyPress}
//                       className="w-full bg-gray-700 border border-gray-600 rounded-lg pl-10 pr-4 py-3 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
//                     />
//                     {searchTerm && (
//                       <button
//                         onClick={clearSearch}
//                         className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
//                       >
//                         <i className="fas fa-times"></i>
//                       </button>
//                     )}
//                   </div>
//                   <button
//                     onClick={handleSearch}
//                     className="bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white px-6 py-3 rounded-lg transition-all duration-200 flex items-center space-x-2 shadow-md"
//                   >
//                     <i className="fas fa-search"></i>
//                     <span className="hidden sm:inline">Ara</span>
//                   </button>
//                 </div>

//                 {selectedItems.length > 0 && activeFilter !== "archived" && (
//                   <div className="flex items-center space-x-3">
//                     <button
//                       onClick={bulkMarkAsRead}
//                       className="bg-green-600 hover:bg-green-700 active:bg-green-800 text-white px-4 py-2 rounded-lg transition-all duration-200 flex items-center space-x-2 shadow-md"
//                       title="Seçilenleri okundu işaretle"
//                     >
//                       <i className="fas fa-check"></i>
//                       <span className="hidden sm:inline">Okundu İşaretle</span>
//                     </button>
//                     <button
//                       onClick={bulkArchive}
//                       className="bg-yellow-600 hover:bg-yellow-700 active:bg-yellow-800 text-white px-4 py-2 rounded-lg transition-all duration-200 flex items-center space-x-2 shadow-md"
//                       title="Seçilenleri arşivle"
//                     >
//                       <i className="fas fa-archive"></i>
//                       <span className="hidden sm:inline">Arşivle</span>
//                     </button>
//                     <span className="text-gray-400 text-sm font-medium">
//                       {selectedItems.length} seçili
//                     </span>
//                   </div>
//                 )}
//               </div>
//             </div>
//           </div>

//           {/* Görevler Listesi */}
//           <div className="bg-gray-800 rounded-xl border border-gray-700 shadow-lg overflow-hidden">
//             <div className="p-6 border-b border-gray-700 bg-gray-750">
//               <h2 className="text-xl font-semibold text-white flex items-center">
//                 <i className="fas fa-tasks mr-3 text-blue-400"></i>
//                 {activeFilter === "archived"
//                   ? "Arşivlenmiş Görevler"
//                   : activeFilter === "unread"
//                   ? "Okunmamış Görevler"
//                   : activeFilter === "read"
//                   ? "Okunmuş Görevler"
//                   : "Tüm Görevler"}
//                 {paginatedData && (
//                   <span className="ml-3 text-gray-400 font-normal">
//                     ({paginatedData.totalCount} toplam)
//                   </span>
//                 )}
//                 {appliedSearchTerm && (
//                   <span className="ml-3 text-yellow-400 text-base font-normal">
//                     - "{appliedSearchTerm}" için arama sonuçları
//                   </span>
//                 )}
//               </h2>
//             </div>

//             <div className="divide-y divide-gray-700">
//               {filteredItems.length === 0 ? (
//                 <div className="p-12 text-center">
//                   <div className="mx-auto w-24 h-24 bg-gray-700 rounded-full flex items-center justify-center mb-6">
//                     <i className="fas fa-inbox text-3xl text-gray-500"></i>
//                   </div>
//                   <h3 className="text-lg font-medium text-gray-300 mb-2">
//                     {appliedSearchTerm
//                       ? "Arama sonucu bulunamadı"
//                       : activeFilter === "archived"
//                       ? "Arşivlenmiş görev yok"
//                       : activeFilter === "unread"
//                       ? "Okunmamış görev yok"
//                       : activeFilter === "read"
//                       ? "Okunmuş görev yok"
//                       : "Görev bulunamadı"}
//                   </h3>
//                   <p className="text-gray-400 mb-6">
//                     {appliedSearchTerm
//                       ? `"${appliedSearchTerm}" araması için sonuç bulunamadı.`
//                       : "Bu filtrede henüz bir görev bulunmuyor."}
//                   </p>
//                   {appliedSearchTerm && (
//                     <button
//                       onClick={clearSearch}
//                       className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg transition-colors duration-200 shadow-md"
//                     >
//                       Aramayı temizle
//                     </button>
//                   )}
//                 </div>
//               ) : (
//                 filteredItems.map((item, index) => (
//                   <div
//                     key={`${item.idA2A2}-${index}`}
//                     className={`p-6 hover:bg-gray-750 transition-all duration-200 ${
//                       selectedItems.includes(Number(item.idA2A2))
//                         ? "bg-gray-750 border-l-4 border-blue-500 shadow-lg"
//                         : ""
//                     }`}
//                   >
//                     <div className="flex items-start space-x-4">
//                       {activeFilter !== "archived" && (
//                         <input
//                           type="checkbox"
//                           checked={selectedItems.includes(Number(item.idA2A2))}
//                           onChange={() => toggleItemSelection(item.idA2A2)}
//                           className="mt-2 w-4 h-4 text-blue-600 bg-gray-700 border-gray-600 rounded focus:ring-blue-500 focus:ring-2 transition-all duration-200"
//                         />
//                       )}

//                       <div className="flex-1 min-w-0">
//                         <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between space-y-4 sm:space-y-0">
//                           <div className="flex-1 min-w-0">
//                             <div className="flex items-start justify-between mb-3">
//                               <h3 className="text-white font-semibold text-lg leading-tight flex-1 mr-8">
//                                 {item.name}
//                               </h3>

//                               <button
//                                 onClick={() => {
//                                   window.electronAPI.openExternal(
//                                     item.documentURL
//                                   );
//                                 }}
//                                 className="bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white px-3 py-2 rounded-lg transition-all mr-4 duration-200 flex items-center space-x-2 shadow-md text-sm font-medium flex-shrink-0"
//                                 title="Windchill'de aç"
//                               >
//                                 <i className="fas fa-external-link-alt text-sm"></i>
//                                 <span className="hidden lg:inline">
//                                   Windchill'de Aç
//                                 </span>
//                               </button>
//                             </div>

//                             <p className="text-gray-300 mb-4 leading-relaxed">
//                               {item.instructions}
//                             </p>

//                             <div className="flex flex-wrap items-center gap-4 text-sm text-gray-400">
//                               <span className="flex items-center">
//                                 <i className="fas fa-calendar-alt mr-2 text-blue-400"></i>
//                                 {new Date(item.createdAt).toLocaleDateString(
//                                   "tr-TR",
//                                   {
//                                     year: "numeric",
//                                     month: "short",
//                                     day: "numeric",
//                                     hour: "2-digit",
//                                     minute: "2-digit",
//                                   }
//                                 )}
//                               </span>
//                               <span className="flex items-center">
//                                 <i className="fas fa-hashtag mr-2 text-blue-400"></i>
//                                 ID: {item.idA2A2}
//                               </span>
//                               {item.isArchived && (
//                                 <span className="flex items-center text-yellow-400 font-medium">
//                                   <i className="fas fa-archive mr-2"></i>
//                                   Arşivlendi
//                                 </span>
//                               )}
//                             </div>
//                           </div>

//                           <div className="flex items-center space-x-3 flex-shrink-0">
//                             <span
//                               className={`px-3 py-2 rounded-lg text-xs font-semibold shadow-md ${
//                                 item.isRead && !item.isArchived
//                                   ? "bg-green-600 text-white"
//                                   : !item.isRead && !item.isArchived
//                                   ? "bg-red-600 text-white"
//                                   : item.isArchived
//                                   ? "bg-yellow-600 text-white"
//                                   : "bg-gray-600 text-white"
//                               }`}
//                             >
//                               {item.isArchived
//                                 ? "Arşivlendi"
//                                 : item.isRead
//                                 ? "Okundu"
//                                 : "Okunmadı"}
//                             </span>

//                             {activeFilter === "archived" ? (
//                               <button
//                                 onClick={() => restoreFromArchive(item.idA2A2)}
//                                 className="bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white p-3 rounded-lg transition-all duration-200 shadow-md"
//                                 title="Arşivden çıkar"
//                               >
//                                 <i className="fas fa-undo"></i>
//                               </button>
//                             ) : (
//                               <div className="flex items-center space-x-2">
//                                 {!item.isRead && (
//                                   <button
//                                     onClick={() => markAsRead(item.idA2A2)}
//                                     className="bg-green-600 hover:bg-green-700 active:bg-green-800 text-white p-3 rounded-lg transition-all duration-200 shadow-md"
//                                     title="Okundu işaretle"
//                                   >
//                                     <i className="fas fa-check"></i>
//                                   </button>
//                                 )}
//                                 <button
//                                   onClick={() => archiveItem(item.idA2A2)}
//                                   className="bg-yellow-600 hover:bg-yellow-700 active:bg-yellow-800 text-white p-3 rounded-lg transition-all duration-200 shadow-md"
//                                   title="Arşivle"
//                                 >
//                                   <i className="fas fa-archive"></i>
//                                 </button>
//                               </div>
//                             )}
//                           </div>
//                         </div>
//                       </div>
//                     </div>
//                   </div>
//                 ))
//               )}
//             </div>

//             {/* Sayfalandırma */}
//             {renderPagination()}
//           </div>
//         </main>
//       </div>
//     </>
//   );
// };

// export default Dashboard;

//Çok Eski kodlar
// import React, { useState, useEffect, useRef, useMemo } from "react";
// import Notification from "./Notification";
// import { useNotification } from "../hooks/useNotification";
// import { useUser } from "../components/Context/UserContext";
// import { WorkItem } from "../backend/Models/WorkItem";
// import ApiConfig from "../config/apiConfig";
// import * as signalR from "@microsoft/signalr";

// interface UserInfo {
//   fullName?: string;
//   eMail?: string;
//   idA2A2?: string;
// }
// interface DashboardProps {
//   onLogout: () => void;
// }

// const Dashboard: React.FC<DashboardProps> = ({ onLogout }) => {
//   const { user } = useUser();
//   const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
//   const [allWorkItems, setAllWorkItems] = useState<WorkItem[]>([]);
//   const [loading, setLoading] = useState(true);
//   const [isListening, setIsListening] = useState(false);
//   const [activeFilter, setActiveFilter] = useState<
//     "all" | "unread" | "read" | "archived"
//   >("all");
//   const [searchTerm, setSearchTerm] = useState("");
//   const [selectedItems, setSelectedItems] = useState<number[]>([]);

//   /* ---------- REFS ---------- */
//   const listenerStartedRef = useRef(false);
//   const refreshTimeoutRef = useRef<NodeJS.Timeout | null>(null);
//   const lastIdsRef = useRef<Set<string>>(new Set());
//   const userInfoRef = useRef<UserInfo | null>(null);

//   /* ---------- SIGNALR CONNECTION ---------- */
//   const [connection, setConnection] = useState<signalR.HubConnection | null>(
//     null
//   );

//   useEffect(() => {
//     userInfoRef.current = userInfo;
//   }, [userInfo]);

//   /* ---------- NOTIFICATION HOOK ---------- */
//   const {
//     notifications,
//     removeNotification,
//     showSuccess,
//     showError,
//     showInfo,
//     sendWindowsNotification,
//   } = useNotification();

//   /* ---------- MEMO: FİLTRELİ LİSTE & SAYAÇ ---------- */
//   const filteredItems = useMemo(() => {
//     let items = allWorkItems.filter((i) => {
//       if (activeFilter === "unread") return !i.isRead && !i.isArchived;
//       if (activeFilter === "read") return i.isRead && !i.isArchived;
//       if (activeFilter === "archived") return i.isArchived;
//       return !i.isArchived;
//     });

//     if (searchTerm.trim()) {
//       const q = searchTerm.toLowerCase();
//       items = items.filter(
//         (i) =>
//           String(i.idA3C4).toLowerCase().includes(q) ||
//           String(i.idA3A4).toLowerCase().includes(q) ||
//           String(i.idA2A2).toLowerCase().includes(q)
//       );
//     }

//     // En yeni üstte olacak şekilde sırala
//     items.sort(
//       (a, b) =>
//         new Date(b.CreatedAt).getTime() - new Date(a.CreatedAt).getTime()
//     );

//     return items;
//   }, [allWorkItems, activeFilter, searchTerm]);

//   const { unreadCount, readCount, archivedCount, totalCount } = useMemo(() => {
//     const active = allWorkItems.filter((i) => !i.isArchived);
//     return {
//       unreadCount: active.filter((i) => !i.isRead).length,
//       readCount: active.filter((i) => i.isRead).length,
//       archivedCount: allWorkItems.filter((i) => i.isArchived).length,
//       totalCount: active.length,
//     };
//   }, [allWorkItems]);

//   /* ---------- API CALLS ---------- */
//   const loadUserData = async (showInitialNotif = false) => {
//     try {
//       setLoading(true);

//       if (!user?.username) {
//         await showError("Hata", "Kullanıcı bilgisi bulunamadı");
//         return;
//       }

//       // LOGIN'DEN GELEN USER BİLGİLERİNİ KULLAN - API'DEN TEKRAR ÇEKME!
//       const info: UserInfo = {
//         fullName: user.displayName,
//         eMail: user.email,
//         idA2A2: user.idA2A2.toString(),
//       };

//       // API'den WorkItem'ları al
//       const token = localStorage.getItem("authToken");
//       const workItemsResponse = await fetch(
//         ApiConfig.getApiUrl(`api/workitem/read-data/${user.idA2A2}`),
//         {
//           method: "GET",
//           headers: {
//             Authorization: `Bearer ${token}`,
//             "Content-Type": "application/json",
//           },
//         }
//       );

//       if (workItemsResponse.ok) {
//         const workItemsData = await workItemsResponse.json();

//         if (workItemsData.success && workItemsData.data) {
//           setAllWorkItems(workItemsData.data);

//           // Sadece ilk yüklemede bildirim göster
//           if (showInitialNotif) {
//             const unreadTasks = workItemsData.data.filter(
//               (task: WorkItem) => !task.isRead && !task.isArchived
//             );
//             if (unreadTasks.length > 0) {
//               await showInfo(
//                 "PTC Windchill - Mevcut Görevler",
//                 `${unreadTasks.length} okunmamış göreviniz var.`,
//                 true
//               );
//             }
//           }
//         }
//       }

//       setUserInfo(info);
//     } catch (error: unknown) {
//       const err = error as Error;
//       await showError(
//         "Hata",
//         `Kullanıcı verileri yüklenemedi: ${err.message || err}`
//       );
//     } finally {
//       setLoading(false);
//     }
//   };

//   /* ---------- API SIGNALR LISTENER ---------- */
//   const startApiListener = async () => {
//     try {
//       if (listenerStartedRef.current) return;

//       const token = localStorage.getItem("authToken");

//       // API'de listener'ı başlat
//       const startResponse = await fetch(
//         ApiConfig.getApiUrl(`api/workitem/start-listener/${user?.idA2A2}`),
//         {
//           method: "POST",
//           headers: {
//             Authorization: `Bearer ${token}`,
//             "Content-Type": "application/json",
//           },
//         }
//       );

//       if (!startResponse.ok) {
//         throw new Error("API listener başlatılamadı");
//       }

//       // SignalR bağlantısı kur
//       const newConnection = new signalR.HubConnectionBuilder()
//         .withUrl(ApiConfig.getApiUrl("hubs/notification"), {
//           withCredentials: true,
//           accessTokenFactory: () => token || "",
//         })
//         .build();

//       newConnection.on("ReceiveNotification", (notification) => {
//         console.log("API SignalR notification received:", notification);

//         // Duplicate check
//         const notificationId = `${notification.id}-${Date.now()}`;
//         if (lastIdsRef.current.has(notificationId)) return;
//         lastIdsRef.current.add(notificationId);
//         if (lastIdsRef.current.size > 50) {
//           const [f] = lastIdsRef.current;
//           lastIdsRef.current.delete(f);
//         }

//         const title =
//           notification.title ||
//           `PTC Windchill - Görev #${notification.data?.[0]?.IdA2A2}`;
//         const msg = notification.message || "Yeni görev atandı";

//         // Bildirimler göster
//         sendWindowsNotification(title, msg);
//         // showInfo(title, msg);

//         // Work items'ı yenile
//         if (userInfoRef.current?.idA2A2) {
//           clearTimeout(refreshTimeoutRef.current as NodeJS.Timeout);
//           refreshTimeoutRef.current = setTimeout(loadUserData, 2000);
//         }
//       });

//       await newConnection.start();
//       setConnection(newConnection);
//       listenerStartedRef.current = true;
//       setIsListening(true);
//       showSuccess("API Dinleyici", "API SignalR dinleyicisi aktif.");
//     } catch (error) {
//       console.error("API SignalR connection error:", error);
//       showError("Hata", "API SignalR bağlantısı kurulamadı");
//     }
//   };

//   /* ---------- MOUNT / UNMOUNT ---------- */
//   useEffect(() => {
//     return () => {
//       if (connection) {
//         connection.stop();
//       }
//     };
//   }, [connection]);

//   // Refresh timeout cleanup
//   useEffect(() => {
//     return () => {
//       if (refreshTimeoutRef.current) {
//         clearTimeout(refreshTimeoutRef.current);
//       }
//     };
//   }, []);

//   /* ---------- USERNAME DEĞİŞTİĞİNDE ---------- */
//   useEffect(() => {
//     if (user?.username) {
//       loadUserData(true);
//       const t = setTimeout(() => startApiListener(), 3000);
//       return () => clearTimeout(t);
//     }
//   }, [user?.username]);

//   const markAsRead = async (idA2A2: number) => {
//     try {
//       const token = localStorage.getItem("authToken");
//       const response = await fetch(
//         ApiConfig.getApiUrl(`api/workitem/update-task/${idA2A2}`),
//         {
//           method: "PUT",
//           headers: {
//             Authorization: `Bearer ${token}`,
//             "Content-Type": "application/json",
//           },
//           body: JSON.stringify({ action: "read" }),
//         }
//       );

//       const result = await response.json();

//       if (result.success) {
//         setAllWorkItems((prev) =>
//           prev.map((item) =>
//             Number(item.idA2A2) === Number(idA2A2)
//               ? { ...item, isRead: true }
//               : item
//           )
//         );
//         await showSuccess("Başarılı", "Görev okundu olarak işaretlendi");
//       } else {
//         await showError("Hata", `Görev güncellenemedi: ${result.message}`);
//       }
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Görev güncellenemedi: ${err.message}`);
//     }
//   };

//   const archiveItem = async (idA2A2: number) => {
//     try {
//       const token = localStorage.getItem("authToken");
//       const response = await fetch(
//         ApiConfig.getApiUrl(`api/workitem/update-task/${idA2A2}`),
//         {
//           method: "PUT",
//           headers: {
//             Authorization: `Bearer ${token}`,
//             "Content-Type": "application/json",
//           },
//           body: JSON.stringify({ action: "archive" }),
//         }
//       );

//       const result = await response.json();

//       if (result.success) {
//         setAllWorkItems((prev) =>
//           prev.map((item) =>
//             Number(item.idA2A2) === Number(idA2A2)
//               ? { ...item, isArchived: true }
//               : item
//           )
//         );
//         await showSuccess("Başarılı", "Görev arşivlendi");
//       } else {
//         await showError("Hata", `Görev güncellenemedi: ${result.message}`);
//       }
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Görev güncellenemedi: ${err.message}`);
//     }
//   };

//   const restoreFromArchive = async (idA2A2: number) => {
//     try {
//       const token = localStorage.getItem("authToken");
//       const response = await fetch(
//         ApiConfig.getApiUrl(`api/workitem/update-task/${idA2A2}`),
//         {
//           method: "PUT",
//           headers: {
//             Authorization: `Bearer ${token}`,
//             "Content-Type": "application/json",
//           },
//           body: JSON.stringify({ action: "unarchive" }),
//         }
//       );

//       const result = await response.json();

//       if (result.success) {
//         setAllWorkItems((prev) =>
//           prev.map((item) =>
//             Number(item.idA2A2) === Number(idA2A2)
//               ? { ...item, isArchived: false }
//               : item
//           )
//         );
//         await showSuccess("Başarılı", "Görev arşivden çıkarıldı");
//       } else {
//         await showError("Hata", `Görev güncellenemedi: ${result.message}`);
//       }
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Görev güncellenemedi: ${err.message}`);
//     }
//   };

//   const toggleItemSelection = (idA2A2: number) => {
//     setSelectedItems((prev) =>
//       prev.includes(Number(idA2A2))
//         ? prev.filter((itemId) => itemId !== Number(idA2A2))
//         : [...prev, Number(idA2A2)]
//     );
//   };

//   const bulkMarkAsRead = async () => {
//     try {
//       const token = localStorage.getItem("authToken");
//       await Promise.all(
//         selectedItems.map((itemId) =>
//           fetch(ApiConfig.getApiUrl(`api/workitem/update-task/${itemId}`), {
//             method: "PUT",
//             headers: {
//               Authorization: `Bearer ${token}`,
//               "Content-Type": "application/json",
//             },
//             body: JSON.stringify({ action: "read" }),
//           })
//         )
//       );

//       setAllWorkItems((prev) =>
//         prev.map((item) =>
//           selectedItems.includes(Number(item.idA2A2))
//             ? { ...item, isRead: true }
//             : item
//         )
//       );

//       setSelectedItems([]);
//       await showSuccess(
//         "Başarılı",
//         `${selectedItems.length} görev okundu olarak işaretlendi`
//       );
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Toplu işlem hatası: ${err.message}`);
//     }
//   };

//   const bulkArchive = async () => {
//     try {
//       const token = localStorage.getItem("authToken");
//       await Promise.all(
//         selectedItems.map((itemId) =>
//           fetch(ApiConfig.getApiUrl(`api/workitem/update-task/${itemId}`), {
//             method: "PUT",
//             headers: {
//               Authorization: `Bearer ${token}`,
//               "Content-Type": "application/json",
//             },
//             body: JSON.stringify({ action: "archive" }),
//           })
//         )
//       );

//       setAllWorkItems((prev) =>
//         prev.map((item) =>
//           selectedItems.includes(Number(item.idA2A2))
//             ? { ...item, isArchived: true }
//             : item
//         )
//       );

//       setSelectedItems([]);
//       await showSuccess("Başarılı", `${selectedItems.length} görev arşivlendi`);
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Toplu işlem hatası: ${err.message}`);
//     }
//   };

//   if (loading) {
//     return (
//       <div className="min-h-screen bg-gray-900 flex items-center justify-center">
//         <div className="text-center">
//           <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
//           <div className="text-white text-xl">Yükleniyor...</div>
//         </div>
//       </div>
//     );
//   }

//   return (
//     <>
//       {notifications.map((n) => (
//         <Notification
//           key={n.id}
//           {...n}
//           onClose={() => removeNotification(n.id)}
//         />
//       ))}

//       <div className="min-h-screen bg-gray-900 text-white">
//         {/* Header */}
//         <header className="bg-gray-800 shadow-lg">
//           <div className="mx-auto px-6 py-4">
//             <div className="flex justify-between items-center">
//               <div className="flex items-center space-x-3">
//                 <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
//                   <i className="fas fa-cogs text-white text-sm"></i>
//                 </div>
//                 <div>
//                   <h1 className="text-xl font-bold text-white">
//                     PTC Windchill Notification System
//                   </h1>
//                   <p className="text-gray-400 text-sm">Görev Yönetim Sistemi</p>
//                 </div>
//               </div>

//               <div className="flex items-center space-x-4">
//                 <div className="text-right">
//                   <p className="text-white font-medium">{userInfo?.fullName}</p>
//                   <p className="text-gray-400 text-sm">{userInfo?.eMail}</p>
//                 </div>
//                 <button
//                   onClick={onLogout}
//                   className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded transition-colors flex items-center space-x-2"
//                 >
//                   <i className="fas fa-sign-out-alt"></i>
//                   <span>Çıkış Yap</span>
//                 </button>
//               </div>
//             </div>
//           </div>
//         </header>

//         <main className="mx-auto px-6 py-6">
//           {/* Dinleyici Durumu */}
//           <div className="mb-6 bg-gray-800 rounded-lg p-6">
//             <div className="flex items-center justify-between">
//               <div className="flex items-center space-x-4">
//                 <div
//                   className={`w-3 h-3 rounded-full ${
//                     isListening ? "bg-green-500 animate-pulse" : "bg-gray-500"
//                   }`}
//                 ></div>
//                 <div>
//                   <h3 className="text-lg font-semibold">API Dinleyici</h3>
//                   <p className="text-gray-400 text-sm">
//                     {isListening
//                       ? "Aktif - API SignalR ile yeni görevler dinleniyor"
//                       : "Pasif - Dinleyici kapalı"}
//                   </p>
//                 </div>
//               </div>
//               <button
//                 onClick={startApiListener}
//                 disabled={isListening}
//                 className={`px-6 py-2 rounded transition-colors flex items-center space-x-2 ${
//                   isListening
//                     ? "bg-gray-600 text-gray-400 cursor-not-allowed"
//                     : "bg-blue-600 hover:bg-blue-700 text-white"
//                 }`}
//               >
//                 <i className="fas fa-wifi"></i>
//                 <span>
//                   {isListening ? "Dinleniyor..." : "API Dinleyiciyi Başlat"}
//                 </span>
//               </button>
//             </div>
//           </div>

//           {/* Kullanıcı Bilgileri */}
//           <div className="mb-6 bg-gray-800 rounded-lg p-6">
//             <h2 className="text-lg font-semibold mb-4 flex items-center">
//               <i className="fas fa-user mr-2 text-blue-400"></i>
//               Kullanıcı Bilgileri
//             </h2>
//             <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
//               <div className="bg-gray-700 rounded-lg p-4">
//                 <p className="text-gray-400 text-sm">Ad Soyad</p>
//                 <p className="text-white font-medium">{userInfo?.fullName}</p>
//               </div>
//               <div className="bg-gray-700 rounded-lg p-4">
//                 <p className="text-gray-400 text-sm">E-posta</p>
//                 <p className="text-white font-medium">{userInfo?.eMail}</p>
//               </div>
//               <div className="bg-gray-700 rounded-lg p-4">
//                 <p className="text-gray-400 text-sm">Kullanıcı ID</p>
//                 <p className="text-white font-medium">{userInfo?.idA2A2}</p>
//               </div>
//             </div>
//           </div>

//           {/* Filtreler ve Arama */}
//           <div className="mb-6 bg-gray-800 rounded-lg p-6">
//             <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0">
//               {/* Filtre Butonları */}
//               <div className="flex flex-wrap gap-2">
//                 <button
//                   onClick={() => setActiveFilter("all")}
//                   className={`px-4 py-2 rounded transition-colors flex items-center space-x-2 ${
//                     activeFilter === "all"
//                       ? "bg-blue-600 text-white"
//                       : "bg-gray-700 text-gray-300 hover:bg-gray-600"
//                   }`}
//                 >
//                   <span>Tümü</span>
//                   <span className="bg-gray-600 px-2 py-1 rounded-full text-xs">
//                     {totalCount}
//                   </span>
//                 </button>
//                 <button
//                   onClick={() => setActiveFilter("unread")}
//                   className={`px-4 py-2 rounded transition-colors flex items-center space-x-2 ${
//                     activeFilter === "unread"
//                       ? "bg-blue-600 text-white"
//                       : "bg-gray-700 text-gray-300 hover:bg-gray-600"
//                   }`}
//                 >
//                   <span>Okunmamış</span>
//                   <span className="bg-red-600 px-2 py-1 rounded-full text-xs">
//                     {unreadCount}
//                   </span>
//                 </button>
//                 <button
//                   onClick={() => setActiveFilter("read")}
//                   className={`px-4 py-2 rounded transition-colors flex items-center space-x-2 ${
//                     activeFilter === "read"
//                       ? "bg-blue-600 text-white"
//                       : "bg-gray-700 text-gray-300 hover:bg-gray-600"
//                   }`}
//                 >
//                   <span>Okunmuş</span>
//                   <span className="bg-green-600 px-2 py-1 rounded-full text-xs">
//                     {readCount}
//                   </span>
//                 </button>
//                 <button
//                   onClick={() => setActiveFilter("archived")}
//                   className={`px-4 py-2 rounded transition-colors flex items-center space-x-2 ${
//                     activeFilter === "archived"
//                       ? "bg-blue-600 text-white"
//                       : "bg-gray-700 text-gray-300 hover:bg-gray-600"
//                   }`}
//                 >
//                   <span>Arşiv</span>
//                   <span className="bg-yellow-600 px-2 py-1 rounded-full text-xs">
//                     {archivedCount}
//                   </span>
//                 </button>
//               </div>

//               {/* Arama ve Toplu İşlemler */}
//               <div className="flex items-center space-x-4">
//                 <div className="relative">
//                   <i className="fas fa-search absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
//                   <input
//                     type="text"
//                     placeholder="Görev ara..."
//                     value={searchTerm}
//                     onChange={(e) => setSearchTerm(e.target.value)}
//                     className="bg-gray-700 border border-gray-600 rounded-lg pl-10 pr-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                   />
//                 </div>

//                 {selectedItems.length > 0 && activeFilter !== "archived" && (
//                   <div className="flex items-center space-x-2">
//                     <button
//                       onClick={bulkMarkAsRead}
//                       className="bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded transition-colors"
//                       title="Seçilenleri okundu işaretle"
//                     >
//                       <i className="fas fa-check"></i>
//                     </button>
//                     <button
//                       onClick={bulkArchive}
//                       className="bg-yellow-600 hover:bg-yellow-700 text-white px-3 py-2 rounded transition-colors"
//                       title="Seçilenleri arşivle"
//                     >
//                       <i className="fas fa-archive"></i>
//                     </button>
//                     <span className="text-gray-400 text-sm">
//                       {selectedItems.length} seçili
//                     </span>
//                   </div>
//                 )}
//               </div>
//             </div>
//           </div>

//           {/* Görevler Listesi */}
//           <div className="bg-gray-800 rounded-lg overflow-hidden">
//             <div className="p-6 border-b border-gray-700">
//               <h2 className="text-xl font-semibold text-white flex items-center">
//                 <i className="fas fa-tasks mr-3 text-blue-400"></i>
//                 {activeFilter === "archived"
//                   ? "Arşivlenmiş Görevler"
//                   : activeFilter === "unread"
//                   ? "Okunmamış Görevler"
//                   : activeFilter === "read"
//                   ? "Okunmuş Görevler"
//                   : "Tüm Görevler"}
//                 <span className="ml-2 text-gray-400">
//                   ({filteredItems.length})
//                 </span>
//                 {searchTerm && (
//                   <span className="ml-2 text-yellow-400 text-sm">
//                     - "{searchTerm}" için arama sonuçları
//                   </span>
//                 )}
//               </h2>
//             </div>

//             <div className="divide-y divide-gray-700">
//               {filteredItems.length === 0 ? (
//                 <div className="p-12 text-center">
//                   <i className="fas fa-inbox text-4xl text-gray-600 mb-4"></i>
//                   <p className="text-gray-400 text-lg">
//                     {searchTerm
//                       ? `"${searchTerm}" araması için sonuç bulunamadı.`
//                       : activeFilter === "archived"
//                       ? "Arşivlenmiş görev bulunamadı."
//                       : activeFilter === "unread"
//                       ? "Okunmamış görev bulunamadı."
//                       : activeFilter === "read"
//                       ? "Okunmuş görev bulunamadı."
//                       : "Görev bulunamadı."}
//                   </p>
//                   {searchTerm && (
//                     <button
//                       onClick={() => setSearchTerm("")}
//                       className="mt-4 text-blue-400 hover:text-blue-300 underline"
//                     >
//                       Aramayı temizle
//                     </button>
//                   )}
//                 </div>
//               ) : (
//                 filteredItems.map((item, index) => (
//                   <div
//                     key={`${item.idA2A2}-${index}`}
//                     className={`p-6 hover:bg-gray-750 transition-colors ${
//                       selectedItems.includes(Number(item.idA2A2))
//                         ? "bg-gray-750 border-l-4 border-blue-500"
//                         : ""
//                     }`}
//                   >
//                     <div className="flex items-start space-x-4">
//                       {activeFilter !== "archived" && (
//                         <input
//                           type="checkbox"
//                           checked={selectedItems.includes(Number(item.idA2A2))}
//                           onChange={() => toggleItemSelection(item.idA2A2)}
//                           className="mt-1 w-4 h-4 text-blue-600 bg-gray-700 border-gray-600 rounded focus:ring-blue-500"
//                         />
//                       )}

//                       <div className="flex-1">
//                         <div className="flex items-start justify-between">
//                           <div className="flex-1">
//                             <p className="text-white font-medium text-lg mb-2">
//                               {item.name}
//                             </p>
//                             <p className="text-gray-300 mb-2">
//                               {item.instructions}
//                             </p>
//                             <div className="flex items-center space-x-4 text-sm text-gray-400">
//                               <span className="flex items-center">
//                                 <i className="fas fa-calendar-alt mr-2"></i>
//                                 {new Date(item.CreatedAt).toLocaleDateString(
//                                   "tr-TR",
//                                   {
//                                     year: "numeric",
//                                     month: "short",
//                                     day: "numeric",
//                                     hour: "2-digit",
//                                     minute: "2-digit",
//                                   }
//                                 )}
//                               </span>
//                               <span className="flex items-center">
//                                 <i className="fas fa-hashtag mr-2"></i>
//                                 ID: {item.idA2A2}
//                               </span>
//                               {item.isArchived && (
//                                 <span className="flex items-center text-yellow-400">
//                                   <i className="fas fa-archive mr-2"></i>
//                                   Arşivlendi
//                                 </span>
//                               )}
//                             </div>
//                           </div>

//                           <div className="flex items-center space-x-3 ml-4">
//                             <span
//                               className={`px-3 py-1 rounded text-xs font-medium ${
//                                 !item.isRead
//                                   ? "bg-red-600 text-white"
//                                   : "bg-green-600 text-white"
//                               }`}
//                             >
//                               {!item.isRead ? "Okunmadı" : "Okundu"}
//                             </span>

//                             {activeFilter === "archived" ? (
//                               <button
//                                 onClick={() => restoreFromArchive(item.idA2A2)}
//                                 className="bg-blue-600 hover:bg-blue-700 text-white p-2 rounded transition-colors"
//                                 title="Arşivden çıkar"
//                               >
//                                 <i className="fas fa-undo"></i>
//                               </button>
//                             ) : (
//                               <div className="flex items-center space-x-2">
//                                 {!item.isRead && (
//                                   <button
//                                     onClick={() => markAsRead(item.idA2A2)}
//                                     className="bg-green-600 hover:bg-green-700 text-white p-2 rounded transition-colors"
//                                     title="Okundu işaretle"
//                                   >
//                                     <i className="fas fa-check"></i>
//                                   </button>
//                                 )}
//                                 <button
//                                   onClick={() => archiveItem(item.idA2A2)}
//                                   className="bg-yellow-600 hover:bg-yellow-700 text-white p-2 rounded transition-colors"
//                                   title="Arşivle"
//                                 >
//                                   <i className="fas fa-archive"></i>
//                                 </button>
//                               </div>
//                             )}
//                           </div>
//                         </div>
//                       </div>
//                     </div>
//                   </div>
//                 ))
//               )}
//             </div>
//           </div>
//         </main>
//       </div>
//     </>
//   );
// };

// export default Dashboard;

// import React, {
//   useState,
//   useEffect,
//   useRef,
//   useCallback,
//   useMemo,
// } from "react";
// import Notification from "./Notification";
// import { useNotification } from "../hooks/useNotification";
// import { useUser } from "../components/Context/UserContext";
// import { WorkItem } from "../backend/Models/WorkItem";

// interface UserInfo {
//   fullName?: string;
//   eMail?: string;
//   idA2A2?: string;
// }
// interface DashboardProps {
//   onLogout: () => void;
// }

// const Dashboard: React.FC<DashboardProps> = ({ onLogout }) => {
//   const { user } = useUser();
//   const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
//   const [allWorkItems, setAllWorkItems] = useState<WorkItem[]>([]);
//   const [loading, setLoading] = useState(true);
//   const [isListening, setIsListening] = useState(false);
//   const [activeFilter, setActiveFilter] = useState<
//     "all" | "unread" | "read" | "archived"
//   >("all");
//   const [searchTerm, setSearchTerm] = useState("");
//   const [selectedItems, setSelectedItems] = useState<number[]>([]);

//   /* ---------- REFS ---------- */
//   const listenerStartedRef = useRef(false);
//   const refreshTimeoutRef = useRef<NodeJS.Timeout | null>(null);
//   const lastIdsRef = useRef<Set<string>>(new Set());
//   const userInfoRef = useRef<UserInfo | null>(null);

//   useEffect(() => {
//     userInfoRef.current = userInfo;
//   }, [userInfo]);

//   /* ---------- NOTIFICATION HOOK ---------- */
//   const {
//     notifications,
//     removeNotification,
//     showSuccess,
//     showError,
//     showInfo,
//     sendWindowsNotification,
//   } = useNotification();

//   /* ---------- MEMO: FİLTRELİ LİSTE & SAYAÇ ---------- */
//   const filteredItems = useMemo(() => {
//     let items = allWorkItems.filter((i) => {
//       if (activeFilter === "unread") return !i.isRead && !i.isArchived;
//       if (activeFilter === "read") return i.isRead && !i.isArchived;
//       if (activeFilter === "archived") return i.isArchived;
//       return !i.isArchived;
//     });

//     if (searchTerm.trim()) {
//       const q = searchTerm.toLowerCase();
//       items = items.filter(
//         (i) =>
//           String(i.idA3C4).toLowerCase().includes(q) ||
//           String(i.idA3A4).toLowerCase().includes(q) ||
//           String(i.idA2A2).toLowerCase().includes(q)
//       );
//     }

//     // En yeni üstte olacak şekilde sırala
//     items.sort(
//       (a, b) =>
//         new Date(b.CreatedAt).getTime() - new Date(a.CreatedAt).getTime()
//     );

//     return items;
//   }, [allWorkItems, activeFilter, searchTerm]);

//   const { unreadCount, readCount, archivedCount, totalCount } = useMemo(() => {
//     const active = allWorkItems.filter((i) => !i.isArchived);
//     return {
//       unreadCount: active.filter((i) => !i.isRead).length,
//       readCount: active.filter((i) => i.isRead).length,
//       archivedCount: allWorkItems.filter((i) => i.isArchived).length,
//       totalCount: active.length,
//     };
//   }, [allWorkItems]);

//   /* ---------- DATA LOAD ---------- */
//   const loadUserData = async (showInitialNotif = false) => {
//     try {
//       setLoading(true);

//       if (!user?.username) {
//         await showError("Hata", "Kullanıcı bilgisi bulunamadı");
//         return;
//       }

//       const wtUserResponse = await window.electronAPI?.getWTUserByName(
//         user.username
//       );

//       if (!wtUserResponse?.success || !wtUserResponse.data) {
//         await showError("Hata", "Kullanıcı veritabanından alınamadı");
//         return;
//       }

//       const info: UserInfo = {
//         fullName: wtUserResponse.data.fullName,
//         eMail: wtUserResponse.data.eMail,
//         idA2A2: wtUserResponse.data.idA2A2,
//       };

//       const response = await window.electronAPI?.getWorkItems(
//         wtUserResponse.data.idA2A2
//       );

//       if (response?.success && response.data) {
//         setAllWorkItems(response.data);

//         // Sadece ilk yüklemede bildirim göster
//         if (showInitialNotif) {
//           const unreadTasks = response.data.filter(
//             (task: WorkItem) => !task.isRead && !task.isArchived
//           );
//           if (unreadTasks.length > 0) {
//             await showInfo(
//               "PTC Windchill - Mevcut Görevler",
//               `${unreadTasks.length} okunmamış göreviniz var.`,
//               true
//             );
//           }
//         }
//       }

//       setUserInfo(info);
//     } catch (error: unknown) {
//       const err = error as Error;
//       await showError(
//         "Hata",
//         `Kullanıcı verileri yüklenemedi: ${err.message || err}`
//       );
//     } finally {
//       setLoading(false);
//     }
//   };

//   const startSqlListener = async () => {
//     const wtUserResponse = await window.electronAPI?.getWTUserByName(
//       user.username
//     );
//     if (listenerStartedRef.current) return;
//     const res = await window.electronAPI?.startSQLListener(
//       wtUserResponse.data.idA2A2
//     );
//     if (res?.success) {
//       listenerStartedRef.current = true;
//       setIsListening(true);
//       showSuccess("Dinleyici", "PTC Windchill dinleyicisi aktif.");
//     } else {
//       showError("Hata", res?.error || "Dinleyici başlatılamadı");
//     }
//   };

//   /* ---------- IPC HANDLER (sabit referans) ---------- */
//   const sendWinRef = useRef(sendWindowsNotification);
//   const showInfoRef = useRef(showInfo);
//   useEffect(() => {
//     sendWinRef.current = sendWindowsNotification;
//   }, [sendWindowsNotification]);
//   useEffect(() => {
//     showInfoRef.current = showInfo;
//   }, [showInfo]);

//   const handleSqlNotification = useCallback((_, data) => {
//     if (!data?.data || (Array.isArray(data.data) && data.data.length === 0))
//       return;

//     const rowId =
//       (Array.isArray(data.data) ? data.data[0]?.idA2A2 : data.data?.idA2A2) ??
//       "";
//     const notificationId = `${rowId}-${data.source}`;
//     if (lastIdsRef.current.has(notificationId)) return;
//     lastIdsRef.current.add(notificationId);
//     if (lastIdsRef.current.size > 50) {
//       const [f] = lastIdsRef.current;
//       lastIdsRef.current.delete(f);
//     }

//     const first = Array.isArray(data.data) ? data.data[0] : data.data;
//     const title = `PTC Windchill - Görev #${first?.idA2A2 || ""}`;
//     const msg = first?.subject || "Yeni görev atandı";

//     sendWinRef.current(title, msg);
//     showInfoRef.current(title, msg);

//     if (userInfoRef.current?.idA2A2) {
//       clearTimeout(refreshTimeoutRef.current as NodeJS.Timeout);
//       refreshTimeoutRef.current = setTimeout(loadUserData, 3000);
//     }
//   }, []);

//   /* ---------- MOUNT / UNMOUNT: Dinleyici ekle ---------- */
//   useEffect(() => {
//     window.electronAPI?.removeAllSqlNotifications?.();
//     window.electronAPI?.onSqlNotification?.(handleSqlNotification);
//     return () => {
//       window.electronAPI?.removeSqlNotification?.(handleSqlNotification);
//     };
//   }, [handleSqlNotification]);

//   // Refresh timeout cleanup
//   useEffect(() => {
//     return () => {
//       if (refreshTimeoutRef.current) {
//         clearTimeout(refreshTimeoutRef.current);
//       }
//     };
//   }, []);

//   /* ---------- USERNAME DEĞİŞTİĞİNDE ---------- */
//   useEffect(() => {
//     if (user?.username) {
//       loadUserData(true);
//       const t = setTimeout(() => startSqlListener(), 3000);
//       return () => clearTimeout(t);
//     }
//   }, [user?.username]);

//   const markAsRead = async (idA2A2: number) => {
//     try {
//       const response = await window.electronAPI?.updateWorkItems(
//         idA2A2,
//         "read"
//       );

//       if (response?.success) {
//         setAllWorkItems((prev) =>
//           prev.map((item) =>
//             Number(item.idA2A2) === Number(idA2A2)
//               ? { ...item, isRead: true }
//               : item
//           )
//         );
//         await showSuccess("Başarılı", "Görev okundu olarak işaretlendi");
//       } else {
//         await showError("Hata", `Görev güncellenemedi: ${response?.error}`);
//       }
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Görev güncellenemedi: ${err.message}`);
//     }
//   };

//   const archiveItem = async (idA2A2: number) => {
//     try {
//       const response = await window.electronAPI?.updateWorkItems(
//         idA2A2,
//         "archive"
//       );

//       if (response?.success) {
//         setAllWorkItems((prev) =>
//           prev.map((item) =>
//             Number(item.idA2A2) === Number(idA2A2)
//               ? { ...item, isArchived: true }
//               : item
//           )
//         );
//         await showSuccess("Başarılı", "Görev arşivlendi");
//       } else {
//         await showError("Hata", `Görev güncellenemedi: ${response?.error}`);
//       }
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Görev güncellenemedi: ${err.message}`);
//     }
//   };

//   const restoreFromArchive = async (idA2A2: number) => {
//     try {
//       const response = await window.electronAPI?.updateWorkItems(
//         idA2A2,
//         "unarchive"
//       );

//       if (response?.success) {
//         setAllWorkItems((prev) =>
//           prev.map((item) =>
//             Number(item.idA2A2) === Number(idA2A2)
//               ? { ...item, isArchived: false }
//               : item
//           )
//         );
//         await showSuccess("Başarılı", "Görev arşivden çıkarıldı");
//       } else {
//         await showError("Hata", `Görev güncellenemedi: ${response?.error}`);
//       }
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Görev güncellenemedi: ${err.message}`);
//     }
//   };
//   const toggleItemSelection = (idA2A2: number) => {
//     setSelectedItems((prev) =>
//       prev.includes(Number(idA2A2))
//         ? prev.filter((itemId) => itemId !== Number(idA2A2))
//         : [...prev, Number(idA2A2)]
//     );
//   };

//   const bulkMarkAsRead = async () => {
//     try {
//       await Promise.all(
//         selectedItems.map((itemId) =>
//           window.electronAPI?.updateWorkItems(itemId, "read")
//         )
//       );

//       setAllWorkItems((prev) =>
//         prev.map((item) =>
//           selectedItems.includes(Number(item.idA2A2))
//             ? { ...item, isRead: true }
//             : item
//         )
//       );

//       setSelectedItems([]);
//       await showSuccess(
//         "Başarılı",
//         `${selectedItems.length} görev okundu olarak işaretlendi`
//       );
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Toplu işlem hatası: ${err.message}`);
//     }
//   };

//   const bulkArchive = async () => {
//     try {
//       await Promise.all(
//         selectedItems.map((itemId) =>
//           window.electronAPI?.updateWorkItems(itemId, "archive")
//         )
//       );

//       setAllWorkItems((prev) =>
//         prev.map((item) =>
//           selectedItems.includes(Number(item.idA2A2))
//             ? { ...item, isArchived: true }
//             : item
//         )
//       );

//       setSelectedItems([]);
//       await showSuccess("Başarılı", `${selectedItems.length} görev arşivlendi`);
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Toplu işlem hatası: ${err.message}`);
//     }
//   };

//   if (loading) {
//     return (
//       <div className="min-h-screen bg-gray-900 flex items-center justify-center">
//         <div className="text-center">
//           <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
//           <div className="text-white text-xl">Yükleniyor...</div>
//         </div>
//       </div>
//     );
//   }

//   return (
//     <>
//       {notifications.map((n) => (
//         <Notification
//           key={n.id}
//           {...n}
//           onClose={() => removeNotification(n.id)}
//         />
//       ))}

//       <div className="min-h-screen bg-gray-900 text-white">
//         {/* Header */}
//         <header className="bg-gray-800 shadow-lg">
//           <div className="mx-auto px-6 py-4">
//             <div className="flex justify-between items-center">
//               <div className="flex items-center space-x-3">
//                 <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
//                   <i className="fas fa-cogs text-white text-sm"></i>
//                 </div>
//                 <div>
//                   <h1 className="text-xl font-bold text-white">
//                     PTC Windchill Notification System
//                   </h1>
//                   <p className="text-gray-400 text-sm">Görev Yönetim Sistemi</p>
//                 </div>
//               </div>

//               <div className="flex items-center space-x-4">
//                 <div className="text-right">
//                   <p className="text-white font-medium">{userInfo?.fullName}</p>
//                   <p className="text-gray-400 text-sm">{userInfo?.eMail}</p>
//                 </div>
//                 <button
//                   onClick={onLogout}
//                   className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded transition-colors flex items-center space-x-2"
//                 >
//                   <i className="fas fa-sign-out-alt"></i>
//                   <span>Çıkış Yap</span>
//                 </button>
//               </div>
//             </div>
//           </div>
//         </header>

//         <main className="mx-auto px-6 py-6">
//           {/* Dinleyici Durumu */}
//           <div className="mb-6 bg-gray-800 rounded-lg p-6">
//             <div className="flex items-center justify-between">
//               <div className="flex items-center space-x-4">
//                 <div
//                   className={`w-3 h-3 rounded-full ${
//                     isListening ? "bg-green-500 animate-pulse" : "bg-gray-500"
//                   }`}
//                 ></div>
//                 <div>
//                   <h3 className="text-lg font-semibold">SQL Dinleyici</h3>
//                   <p className="text-gray-400 text-sm">
//                     {isListening
//                       ? "Aktif - Yeni görevler için dinleniyor (Service Broker + Polling)"
//                       : "Pasif - Dinleyici kapalı"}
//                   </p>
//                 </div>
//               </div>
//               <button
//                 onClick={startSqlListener}
//                 disabled={isListening}
//                 className={`px-6 py-2 rounded transition-colors flex items-center space-x-2 ${
//                   isListening
//                     ? "bg-gray-600 text-gray-400 cursor-not-allowed"
//                     : "bg-green-600 hover:bg-green-700 text-white"
//                 }`}
//               >
//                 <i
//                   className={`fas ${isListening ? "fa-pause" : "fa-play"}`}
//                 ></i>
//                 <span>
//                   {isListening ? "Dinleniyor..." : "Dinleyiciyi Başlat"}
//                 </span>
//               </button>
//             </div>
//           </div>

//           {/* Kullanıcı Bilgileri */}
//           <div className="mb-6 bg-gray-800 rounded-lg p-6">
//             <h2 className="text-lg font-semibold mb-4 flex items-center">
//               <i className="fas fa-user mr-2 text-blue-400"></i>
//               Kullanıcı Bilgileri
//             </h2>
//             <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
//               <div className="bg-gray-700 rounded-lg p-4">
//                 <p className="text-gray-400 text-sm">Ad Soyad</p>
//                 <p className="text-white font-medium">{userInfo?.fullName}</p>
//               </div>
//               <div className="bg-gray-700 rounded-lg p-4">
//                 <p className="text-gray-400 text-sm">E-posta</p>
//                 <p className="text-white font-medium">{userInfo?.eMail}</p>
//               </div>
//               <div className="bg-gray-700 rounded-lg p-4">
//                 <p className="text-gray-400 text-sm">Kullanıcı ID</p>
//                 <p className="text-white font-medium">{userInfo?.idA2A2}</p>
//               </div>
//             </div>
//           </div>

//           {/* Filtreler ve Arama */}
//           <div className="mb-6 bg-gray-800 rounded-lg p-6">
//             <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0">
//               {/* Filtre Butonları */}
//               <div className="flex flex-wrap gap-2">
//                 <button
//                   onClick={() => setActiveFilter("all")}
//                   className={`px-4 py-2 rounded transition-colors flex items-center space-x-2 ${
//                     activeFilter === "all"
//                       ? "bg-blue-600 text-white"
//                       : "bg-gray-700 text-gray-300 hover:bg-gray-600"
//                   }`}
//                 >
//                   <span>Tümü</span>
//                   <span className="bg-gray-600 px-2 py-1 rounded-full text-xs">
//                     {totalCount}
//                   </span>
//                 </button>
//                 <button
//                   onClick={() => setActiveFilter("unread")}
//                   className={`px-4 py-2 rounded transition-colors flex items-center space-x-2 ${
//                     activeFilter === "unread"
//                       ? "bg-blue-600 text-white"
//                       : "bg-gray-700 text-gray-300 hover:bg-gray-600"
//                   }`}
//                 >
//                   <span>Okunmamış</span>
//                   <span className="bg-red-600 px-2 py-1 rounded-full text-xs">
//                     {unreadCount}
//                   </span>
//                 </button>
//                 <button
//                   onClick={() => setActiveFilter("read")}
//                   className={`px-4 py-2 rounded transition-colors flex items-center space-x-2 ${
//                     activeFilter === "read"
//                       ? "bg-blue-600 text-white"
//                       : "bg-gray-700 text-gray-300 hover:bg-gray-600"
//                   }`}
//                 >
//                   <span>Okunmuş</span>
//                   <span className="bg-green-600 px-2 py-1 rounded-full text-xs">
//                     {readCount}
//                   </span>
//                 </button>
//                 <button
//                   onClick={() => setActiveFilter("archived")}
//                   className={`px-4 py-2 rounded transition-colors flex items-center space-x-2 ${
//                     activeFilter === "archived"
//                       ? "bg-blue-600 text-white"
//                       : "bg-gray-700 text-gray-300 hover:bg-gray-600"
//                   }`}
//                 >
//                   <span>Arşiv</span>
//                   <span className="bg-yellow-600 px-2 py-1 rounded-full text-xs">
//                     {archivedCount}
//                   </span>
//                 </button>
//               </div>

//               {/* Arama ve Toplu İşlemler */}
//               <div className="flex items-center space-x-4">
//                 <div className="relative">
//                   <i className="fas fa-search absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
//                   <input
//                     type="text"
//                     placeholder="Görev ara..."
//                     value={searchTerm}
//                     onChange={(e) => setSearchTerm(e.target.value)}
//                     className="bg-gray-700 border border-gray-600 rounded-lg pl-10 pr-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                   />
//                 </div>

//                 {selectedItems.length > 0 && activeFilter !== "archived" && (
//                   <div className="flex items-center space-x-2">
//                     <button
//                       onClick={bulkMarkAsRead}
//                       className="bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded transition-colors"
//                       title="Seçilenleri okundu işaretle"
//                     >
//                       <i className="fas fa-check"></i>
//                     </button>
//                     <button
//                       onClick={bulkArchive}
//                       className="bg-yellow-600 hover:bg-yellow-700 text-white px-3 py-2 rounded transition-colors"
//                       title="Seçilenleri arşivle"
//                     >
//                       <i className="fas fa-archive"></i>
//                     </button>
//                     <span className="text-gray-400 text-sm">
//                       {selectedItems.length} seçili
//                     </span>
//                   </div>
//                 )}
//               </div>
//             </div>
//           </div>

//           {/* Görevler Listesi */}
//           <div className="bg-gray-800 rounded-lg overflow-hidden">
//             <div className="p-6 border-b border-gray-700">
//               <h2 className="text-xl font-semibold text-white flex items-center">
//                 <i className="fas fa-tasks mr-3 text-blue-400"></i>
//                 {activeFilter === "archived"
//                   ? "Arşivlenmiş Görevler"
//                   : activeFilter === "unread"
//                   ? "Okunmamış Görevler"
//                   : activeFilter === "read"
//                   ? "Okunmuş Görevler"
//                   : "Tüm Görevler"}
//                 <span className="ml-2 text-gray-400">
//                   ({filteredItems.length})
//                 </span>
//                 {searchTerm && (
//                   <span className="ml-2 text-yellow-400 text-sm">
//                     - "{searchTerm}" için arama sonuçları
//                   </span>
//                 )}
//               </h2>
//             </div>

//             <div className="divide-y divide-gray-700">
//               {filteredItems.length === 0 ? (
//                 <div className="p-12 text-center">
//                   <i className="fas fa-inbox text-4xl text-gray-600 mb-4"></i>
//                   <p className="text-gray-400 text-lg">
//                     {searchTerm
//                       ? `"${searchTerm}" araması için sonuç bulunamadı.`
//                       : activeFilter === "archived"
//                       ? "Arşivlenmiş görev bulunamadı."
//                       : activeFilter === "unread"
//                       ? "Okunmamış görev bulunamadı."
//                       : activeFilter === "read"
//                       ? "Okunmuş görev bulunamadı."
//                       : "Görev bulunamadı."}
//                   </p>
//                   {searchTerm && (
//                     <button
//                       onClick={() => setSearchTerm("")}
//                       className="mt-4 text-blue-400 hover:text-blue-300 underline"
//                     >
//                       Aramayı temizle
//                     </button>
//                   )}
//                 </div>
//               ) : (
//                 filteredItems.map((item, index) => (
//                   <div
//                     key={`${item.idA2A2}-${index}`}
//                     className={`p-6 hover:bg-gray-750 transition-colors ${
//                       selectedItems.includes(Number(item.idA2A2))
//                         ? "bg-gray-750 border-l-4 border-blue-500"
//                         : ""
//                     }`}
//                   >
//                     <div className="flex items-start space-x-4">
//                       {activeFilter !== "archived" && (
//                         <input
//                           type="checkbox"
//                           checked={selectedItems.includes(Number(item.idA2A2))}
//                           onChange={() => toggleItemSelection(item.idA2A2)}
//                           className="mt-1 w-4 h-4 text-blue-600 bg-gray-700 border-gray-600 rounded focus:ring-blue-500"
//                         />
//                       )}

//                       <div className="flex-1">
//                         <div className="flex items-start justify-between">
//                           <div className="flex-1">
//                             <p className="text-white font-medium text-lg mb-2">
//                               {item.name}
//                             </p>
//                             <p className="text-gray-300 mb-2">
//                               {item.instructions}
//                             </p>
//                             <div className="flex items-center space-x-4 text-sm text-gray-400">
//                               <span className="flex items-center">
//                                 <i className="fas fa-calendar-alt mr-2"></i>
//                                 {new Date(item.CreatedAt).toLocaleDateString(
//                                   "tr-TR",
//                                   {
//                                     year: "numeric",
//                                     month: "short",
//                                     day: "numeric",
//                                     hour: "2-digit",
//                                     minute: "2-digit",
//                                   }
//                                 )}
//                               </span>
//                               <span className="flex items-center">
//                                 <i className="fas fa-hashtag mr-2"></i>
//                                 ID: {item.idA2A2}
//                               </span>
//                               {item.isArchived && (
//                                 <span className="flex items-center text-yellow-400">
//                                   <i className="fas fa-archive mr-2"></i>
//                                   Arşivlendi
//                                 </span>
//                               )}
//                             </div>
//                           </div>

//                           <div className="flex items-center space-x-3 ml-4">
//                             <span
//                               className={`px-3 py-1 rounded text-xs font-medium ${
//                                 !item.isRead
//                                   ? "bg-red-600 text-white"
//                                   : "bg-green-600 text-white"
//                               }`}
//                             >
//                               {!item.isRead ? "Okunmadı" : "Okundu"}
//                             </span>

//                             {activeFilter === "archived" ? (
//                               <button
//                                 onClick={() => restoreFromArchive(item.idA2A2)}
//                                 className="bg-blue-600 hover:bg-blue-700 text-white p-2 rounded transition-colors"
//                                 title="Arşivden çıkar"
//                               >
//                                 <i className="fas fa-undo"></i>
//                               </button>
//                             ) : (
//                               <div className="flex items-center space-x-2">
//                                 {!item.isRead && (
//                                   <button
//                                     onClick={() => markAsRead(item.idA2A2)}
//                                     className="bg-green-600 hover:bg-green-700 text-white p-2 rounded transition-colors"
//                                     title="Okundu işaretle"
//                                   >
//                                     <i className="fas fa-check"></i>
//                                   </button>
//                                 )}
//                                 <button
//                                   onClick={() => archiveItem(item.idA2A2)}
//                                   className="bg-yellow-600 hover:bg-yellow-700 text-white p-2 rounded transition-colors"
//                                   title="Arşivle"
//                                 >
//                                   <i className="fas fa-archive"></i>
//                                 </button>
//                               </div>
//                             )}
//                           </div>
//                         </div>
//                       </div>
//                     </div>
//                   </div>
//                 ))
//               )}
//             </div>
//           </div>
//         </main>
//       </div>
//     </>
//   );
// };

// export default Dashboard;

// // Dashboard.tsx – Düzeltilmiş versiyon
// import React, {
//   useState,
//   useEffect,
//   useRef,
//   useCallback,
//   useMemo,
// } from "react";
// import Notification from "./Notification";
// import { useNotification } from "../hooks/useNotification";
// import { useUser } from "../components/Context/UserContext";
// import { WorkItem } from "../backend/Models/WorkItem";

// interface UserInfo {
//   fullName?: string;
//   eMail?: string;
//   idA2A2?: string;
// }
// interface DashboardProps {
//   onLogout: () => void;
// }

// const Dashboard: React.FC<DashboardProps> = ({ onLogout }) => {
//   const { user } = useUser();
//   const [userInfo, setUserInfo] = useState<UserInfo | null>(null);
//   const [allWorkItems, setAllWorkItems] = useState<WorkItem[]>([]);
//   const [loading, setLoading] = useState(true);
//   const [isListening, setIsListening] = useState(false);
//   const [activeFilter, setActiveFilter] = useState<
//     "all" | "unread" | "read" | "archived"
//   >("all");
//   const [searchTerm, setSearchTerm] = useState("");
//   const [selectedItems, setSelectedItems] = useState<number[]>([]);

//   /* ---------- REFS ---------- */
//   const listenerStartedRef = useRef(false);
//   const refreshTimeoutRef = useRef<NodeJS.Timeout | null>(null);
//   const lastIdsRef = useRef<Set<string>>(new Set());
//   const userInfoRef = useRef<UserInfo | null>(null);

//   useEffect(() => {
//     userInfoRef.current = userInfo;
//   }, [userInfo]);

//   /* ---------- NOTIFICATION HOOK ---------- */
//   const {
//     notifications,
//     removeNotification,
//     showSuccess,
//     showError,
//     showInfo,
//     sendWindowsNotification,
//   } = useNotification();

//   /* ---------- MEMO: FİLTRELİ LİSTE & SAYAÇ ---------- */
//   const filteredItems = useMemo(() => {
//     let items = allWorkItems.filter((i) => {
//       if (activeFilter === "unread") return !i.isRead && !i.isArchived;
//       if (activeFilter === "read") return i.isRead && !i.isArchived;
//       if (activeFilter === "archived") return i.isArchived;
//       return !i.isArchived;
//     });

//     if (searchTerm.trim()) {
//       const q = searchTerm.toLowerCase();
//       items = items.filter(
//         (i) =>
//           `${i.idA3C4}`.toLowerCase().includes(q) ||
//           `${i.idA3A4}`.toLowerCase().includes(q) ||
//           `${i.idA2A2}`.includes(searchTerm)
//       );
//     }
//     return items;
//   }, [allWorkItems, activeFilter, searchTerm]);

//   const { unreadCount, readCount, archivedCount, totalCount } = useMemo(() => {
//     const active = allWorkItems.filter((i) => !i.isArchived);
//     return {
//       unreadCount: active.filter((i) => !i.isRead).length,
//       readCount: active.filter((i) => i.isRead).length,
//       archivedCount: allWorkItems.filter((i) => i.isArchived).length,
//       totalCount: active.length,
//     };
//   }, [allWorkItems]);

//   /* ---------- DATA LOAD ---------- */
//   const loadUserData = async (showInitialNotif = false) => {
//     try {
//       setLoading(true);

//       if (!user?.username) {
//         await showError("Hata", "Kullanıcı bilgisi bulunamadı");
//         return;
//       }

//       const wtUserResponse = await window.electronAPI?.getWTUserByName(
//         user.username
//       );

//       if (!wtUserResponse?.success || !wtUserResponse.data) {
//         await showError("Hata", "Kullanıcı veritabanından alınamadı");
//         return;
//       }

//       const info: UserInfo = {
//         fullName: wtUserResponse.data.fullName,
//         eMail: wtUserResponse.data.eMail,
//         idA2A2: wtUserResponse.data.idA2A2,
//       };

//       const response = await window.electronAPI?.getWorkItems(
//         wtUserResponse.data.idA2A2
//       );

//       if (response?.success && response.data) {
//         setAllWorkItems(response.data);

//         // Sadece ilk yüklemede bildirim göster
//         if (showInitialNotif) {
//           const unreadTasks = response.data.filter(
//             (task: WorkItem) => !task.isRead && !task.isArchived
//           );
//           if (unreadTasks.length > 0) {
//             await showInfo(
//               "PTC Windchill - Mevcut Görevler",
//               `${unreadTasks.length} okunmamış göreviniz var.`,
//               true
//             );
//           }
//         }
//       }

//       setUserInfo(info);
//     } catch (error: unknown) {
//       const err = error as Error;
//       await showError(
//         "Hata",
//         `Kullanıcı verileri yüklenemedi: ${err.message || err}`
//       );
//     } finally {
//       setLoading(false);
//     }
//   };

//   const startSqlListener = async () => {
//     if (listenerStartedRef.current) return;
//     const res = await window.electronAPI?.startSQLListener();
//     if (res?.success) {
//       listenerStartedRef.current = true;
//       setIsListening(true);
//       showSuccess("Dinleyici", "PTC Windchill dinleyicisi aktif.");
//     } else {
//       showError("Hata", res?.error || "Dinleyici başlatılamadı");
//     }
//   };

//   /* ---------- IPC HANDLER (sabit referans) ---------- */
//   const sendWinRef = useRef(sendWindowsNotification);
//   const showInfoRef = useRef(showInfo);
//   useEffect(() => {
//     sendWinRef.current = sendWindowsNotification;
//   }, [sendWindowsNotification]);
//   useEffect(() => {
//     showInfoRef.current = showInfo;
//   }, [showInfo]);

//   const handleSqlNotification = useCallback((_, data) => {
//     const rowId =
//       (Array.isArray(data.data) ? data.data[0]?.idA2A2 : data.data?.idA2A2) ??
//       "";
//     const notificationId = `${rowId}-${data.source}`;
//     if (lastIdsRef.current.has(notificationId)) return;
//     lastIdsRef.current.add(notificationId);
//     if (lastIdsRef.current.size > 50) {
//       const [f] = lastIdsRef.current;
//       lastIdsRef.current.delete(f);
//     }

//     const first = Array.isArray(data.data) ? data.data[0] : data.data;
//     const title = `PTC Windchill - Görev #${first?.idA2A2 || ""}`;
//     const msg = first?.subject || "Yeni görev atandı";

//     sendWinRef.current(title, msg);
//     showInfoRef.current(title, msg);

//     if (userInfoRef.current?.idA2A2) {
//       clearTimeout(refreshTimeoutRef.current as NodeJS.Timeout);
//       refreshTimeoutRef.current = setTimeout(loadUserData, 3000);
//     }
//   }, []);

//   /* ---------- MOUNT / UNMOUNT: Dinleyici ekle ---------- */
//   useEffect(() => {
//     window.electronAPI?.removeAllSqlNotifications?.();
//     window.electronAPI?.onSqlNotification?.(handleSqlNotification);
//     return () => {
//       window.electronAPI?.removeSqlNotification?.(handleSqlNotification);
//     };
//   }, [handleSqlNotification]);

//   /* ---------- USERNAME DEĞİŞTİĞİNDE ---------- */
//   useEffect(() => {
//     if (user?.username) {
//       loadUserData(true);
//       const t = setTimeout(() => startSqlListener(), 3000);
//       return () => clearTimeout(t);
//     }
//   }, [user?.username]);

//   const markAsRead = async (idA2A2: number) => {
//     try {
//       const response = await window.electronAPI?.updateWorkItems(
//         idA2A2,
//         "read"
//       );

//       if (response?.success) {
//         setAllWorkItems((prev) =>
//           prev.map((item) =>
//             // ✅ Tip dönüşümü ekle
//             Number(item.idA2A2) === Number(idA2A2)
//               ? { ...item, isRead: true }
//               : item
//           )
//         );
//         await showSuccess("Başarılı", "Görev okundu olarak işaretlendi");
//       } else {
//         await showError("Hata", `Görev güncellenemedi: ${response?.error}`);
//       }
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Görev güncellenemedi: ${err.message}`);
//     }
//   };

//   const archiveItem = async (idA2A2: number) => {
//     try {
//       const response = await window.electronAPI?.updateWorkItems(
//         idA2A2,
//         "archive"
//       );

//       if (response?.success) {
//         setAllWorkItems((prev) =>
//           prev.map((item) =>
//             // ✅ Tip dönüşümü ekle
//             Number(item.idA2A2) === Number(idA2A2)
//               ? { ...item, isArchived: true }
//               : item
//           )
//         );
//         await showSuccess("Başarılı", "Görev arşivlendi");
//       } else {
//         await showError("Hata", `Görev güncellenemedi: ${response?.error}`);
//       }
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Görev güncellenemedi: ${err.message}`);
//     }
//   };

//   const restoreFromArchive = async (idA2A2: number) => {
//     try {
//       const response = await window.electronAPI?.updateWorkItems(
//         idA2A2,
//         "unarchive"
//       );

//       if (response?.success) {
//         setAllWorkItems((prev) =>
//           prev.map((item) =>
//             // ✅ Tip dönüşümü ekle
//             Number(item.idA2A2) === Number(idA2A2)
//               ? { ...item, isArchived: false }
//               : item
//           )
//         );
//         await showSuccess("Başarılı", "Görev arşivden çıkarıldı");
//       } else {
//         await showError("Hata", `Görev güncellenemedi: ${response?.error}`);
//       }
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Görev güncellenemedi: ${err.message}`);
//     }
//   };
//   const toggleItemSelection = (idA2A2: number) => {
//     setSelectedItems((prev) =>
//       prev.includes(Number(idA2A2))
//         ? prev.filter((itemId) => itemId !== Number(idA2A2))
//         : [...prev, Number(idA2A2)]
//     );
//   };

//   const bulkMarkAsRead = async () => {
//     try {
//       for (const itemId of selectedItems) {
//         await window.electronAPI?.updateWorkItems(itemId, "read");
//       }

//       setAllWorkItems((prev) =>
//         prev.map((item) =>
//           selectedItems.includes(Number(item.idA2A2))
//             ? { ...item, isRead: true }
//             : item
//         )
//       );

//       setSelectedItems([]);
//       await showSuccess(
//         "Başarılı",
//         `${selectedItems.length} görev okundu olarak işaretlendi`
//       );
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Toplu işlem hatası: ${err.message}`);
//     }
//   };

//   const bulkArchive = async () => {
//     try {
//       for (const itemId of selectedItems) {
//         await window.electronAPI?.updateWorkItems(itemId, "archive");
//       }

//       setAllWorkItems((prev) =>
//         prev.map((item) =>
//           selectedItems.includes(Number(item.idA2A2))
//             ? { ...item, isArchived: true }
//             : item
//         )
//       );

//       setSelectedItems([]);
//       await showSuccess("Başarılı", `${selectedItems.length} görev arşivlendi`);
//     } catch (error) {
//       const err = error as Error;
//       await showError("Hata", `Toplu işlem hatası: ${err.message}`);
//     }
//   };

//   if (loading) {
//     return (
//       <div className="min-h-screen bg-gray-900 flex items-center justify-center">
//         <div className="text-center">
//           <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
//           <div className="text-white text-xl">Yükleniyor...</div>
//         </div>
//       </div>
//     );
//   }

//   return (
//     <>
//       {notifications.map((n) => (
//         <Notification
//           key={n.id}
//           {...n}
//           onClose={() => removeNotification(n.id)}
//         />
//       ))}

//       <div className="min-h-screen bg-gray-900 text-white">
//         {/* Header */}
//         <header className="bg-gray-800 shadow-lg">
//           <div className="mx-auto px-6 py-4">
//             <div className="flex justify-between items-center">
//               <div className="flex items-center space-x-3">
//                 <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
//                   <i className="fas fa-cogs text-white text-sm"></i>
//                 </div>
//                 <div>
//                   <h1 className="text-xl font-bold text-white">
//                     PTC Windchill Notification System
//                   </h1>
//                   <p className="text-gray-400 text-sm">Görev Yönetim Sistemi</p>
//                 </div>
//               </div>

//               <div className="flex items-center space-x-4">
//                 <div className="text-right">
//                   <p className="text-white font-medium">{userInfo?.fullName}</p>
//                   <p className="text-gray-400 text-sm">{userInfo?.eMail}</p>
//                 </div>
//                 <button
//                   onClick={onLogout}
//                   className="bg-red-600 hover:bg-red-700 px-4 py-2 rounded transition-colors flex items-center space-x-2"
//                 >
//                   <i className="fas fa-sign-out-alt"></i>
//                   <span>Çıkış Yap</span>
//                 </button>
//               </div>
//             </div>
//           </div>
//         </header>

//         <main className="mx-auto px-6 py-6">
//           {/* Dinleyici Durumu */}
//           <div className="mb-6 bg-gray-800 rounded-lg p-6">
//             <div className="flex items-center justify-between">
//               <div className="flex items-center space-x-4">
//                 <div
//                   className={`w-3 h-3 rounded-full ${
//                     isListening ? "bg-green-500 animate-pulse" : "bg-gray-500"
//                   }`}
//                 ></div>
//                 <div>
//                   <h3 className="text-lg font-semibold">SQL Dinleyici</h3>
//                   <p className="text-gray-400 text-sm">
//                     {isListening
//                       ? "Aktif - Yeni görevler için dinleniyor (Service Broker + Polling)"
//                       : "Pasif - Dinleyici kapalı"}
//                   </p>
//                 </div>
//               </div>
//               <button
//                 onClick={startSqlListener}
//                 disabled={isListening}
//                 className={`px-6 py-2 rounded transition-colors flex items-center space-x-2 ${
//                   isListening
//                     ? "bg-gray-600 text-gray-400 cursor-not-allowed"
//                     : "bg-green-600 hover:bg-green-700 text-white"
//                 }`}
//               >
//                 <i
//                   className={`fas ${isListening ? "fa-pause" : "fa-play"}`}
//                 ></i>
//                 <span>
//                   {isListening ? "Dinleniyor..." : "Dinleyiciyi Başlat"}
//                 </span>
//               </button>
//             </div>
//           </div>

//           {/* Kullanıcı Bilgileri */}
//           <div className="mb-6 bg-gray-800 rounded-lg p-6">
//             <h2 className="text-lg font-semibold mb-4 flex items-center">
//               <i className="fas fa-user mr-2 text-blue-400"></i>
//               Kullanıcı Bilgileri
//             </h2>
//             <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
//               <div className="bg-gray-700 rounded-lg p-4">
//                 <p className="text-gray-400 text-sm">Ad Soyad</p>
//                 <p className="text-white font-medium">{userInfo?.fullName}</p>
//               </div>
//               <div className="bg-gray-700 rounded-lg p-4">
//                 <p className="text-gray-400 text-sm">E-posta</p>
//                 <p className="text-white font-medium">{userInfo?.eMail}</p>
//               </div>
//               <div className="bg-gray-700 rounded-lg p-4">
//                 <p className="text-gray-400 text-sm">Kullanıcı ID</p>
//                 <p className="text-white font-medium">{userInfo?.idA2A2}</p>
//               </div>
//             </div>
//           </div>

//           {/* Filtreler ve Arama */}
//           <div className="mb-6 bg-gray-800 rounded-lg p-6">
//             <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between space-y-4 lg:space-y-0">
//               {/* Filtre Butonları */}
//               <div className="flex flex-wrap gap-2">
//                 <button
//                   onClick={() => setActiveFilter("all")}
//                   className={`px-4 py-2 rounded transition-colors flex items-center space-x-2 ${
//                     activeFilter === "all"
//                       ? "bg-blue-600 text-white"
//                       : "bg-gray-700 text-gray-300 hover:bg-gray-600"
//                   }`}
//                 >
//                   <span>Tümü</span>
//                   <span className="bg-gray-600 px-2 py-1 rounded-full text-xs">
//                     {totalCount}
//                   </span>
//                 </button>
//                 <button
//                   onClick={() => setActiveFilter("unread")}
//                   className={`px-4 py-2 rounded transition-colors flex items-center space-x-2 ${
//                     activeFilter === "unread"
//                       ? "bg-blue-600 text-white"
//                       : "bg-gray-700 text-gray-300 hover:bg-gray-600"
//                   }`}
//                 >
//                   <span>Okunmamış</span>
//                   <span className="bg-red-600 px-2 py-1 rounded-full text-xs">
//                     {unreadCount}
//                   </span>
//                 </button>
//                 <button
//                   onClick={() => setActiveFilter("read")}
//                   className={`px-4 py-2 rounded transition-colors flex items-center space-x-2 ${
//                     activeFilter === "read"
//                       ? "bg-blue-600 text-white"
//                       : "bg-gray-700 text-gray-300 hover:bg-gray-600"
//                   }`}
//                 >
//                   <span>Okunmuş</span>
//                   <span className="bg-green-600 px-2 py-1 rounded-full text-xs">
//                     {readCount}
//                   </span>
//                 </button>
//                 <button
//                   onClick={() => setActiveFilter("archived")}
//                   className={`px-4 py-2 rounded transition-colors flex items-center space-x-2 ${
//                     activeFilter === "archived"
//                       ? "bg-blue-600 text-white"
//                       : "bg-gray-700 text-gray-300 hover:bg-gray-600"
//                   }`}
//                 >
//                   <span>Arşiv</span>
//                   <span className="bg-yellow-600 px-2 py-1 rounded-full text-xs">
//                     {archivedCount}
//                   </span>
//                 </button>
//               </div>

//               {/* Arama ve Toplu İşlemler */}
//               <div className="flex items-center space-x-4">
//                 <div className="relative">
//                   <i className="fas fa-search absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"></i>
//                   <input
//                     type="text"
//                     placeholder="Görev ara..."
//                     value={searchTerm}
//                     onChange={(e) => setSearchTerm(e.target.value)}
//                     className="bg-gray-700 border border-gray-600 rounded-lg pl-10 pr-4 py-2 text-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
//                   />
//                 </div>

//                 {selectedItems.length > 0 && activeFilter !== "archived" && (
//                   <div className="flex items-center space-x-2">
//                     <button
//                       onClick={bulkMarkAsRead}
//                       className="bg-green-600 hover:bg-green-700 text-white px-3 py-2 rounded transition-colors"
//                       title="Seçilenleri okundu işaretle"
//                     >
//                       <i className="fas fa-check"></i>
//                     </button>
//                     <button
//                       onClick={bulkArchive}
//                       className="bg-yellow-600 hover:bg-yellow-700 text-white px-3 py-2 rounded transition-colors"
//                       title="Seçilenleri arşivle"
//                     >
//                       <i className="fas fa-archive"></i>
//                     </button>
//                     <span className="text-gray-400 text-sm">
//                       {selectedItems.length} seçili
//                     </span>
//                   </div>
//                 )}
//               </div>
//             </div>
//           </div>

//           {/* Görevler Listesi */}
//           <div className="bg-gray-800 rounded-lg overflow-hidden">
//             <div className="p-6 border-b border-gray-700">
//               <h2 className="text-xl font-semibold text-white flex items-center">
//                 <i className="fas fa-tasks mr-3 text-blue-400"></i>
//                 {activeFilter === "archived"
//                   ? "Arşivlenmiş Görevler"
//                   : activeFilter === "unread"
//                   ? "Okunmamış Görevler"
//                   : activeFilter === "read"
//                   ? "Okunmuş Görevler"
//                   : "Tüm Görevler"}
//                 <span className="ml-2 text-gray-400">
//                   ({filteredItems.length})
//                 </span>
//                 {searchTerm && (
//                   <span className="ml-2 text-yellow-400 text-sm">
//                     - "{searchTerm}" için arama sonuçları
//                   </span>
//                 )}
//               </h2>
//             </div>

//             <div className="divide-y divide-gray-700">
//               {filteredItems.length === 0 ? (
//                 <div className="p-12 text-center">
//                   <i className="fas fa-inbox text-4xl text-gray-600 mb-4"></i>
//                   <p className="text-gray-400 text-lg">
//                     {searchTerm
//                       ? `"${searchTerm}" araması için sonuç bulunamadı.`
//                       : activeFilter === "archived"
//                       ? "Arşivlenmiş görev bulunamadı."
//                       : activeFilter === "unread"
//                       ? "Okunmamış görev bulunamadı."
//                       : activeFilter === "read"
//                       ? "Okunmuş görev bulunamadı."
//                       : "Görev bulunamadı."}
//                   </p>
//                   {searchTerm && (
//                     <button
//                       onClick={() => setSearchTerm("")}
//                       className="mt-4 text-blue-400 hover:text-blue-300 underline"
//                     >
//                       Aramayı temizle
//                     </button>
//                   )}
//                 </div>
//               ) : (
//                 filteredItems.map((item, index) => (
//                   <div
//                     key={`${item.idA2A2}-${index}`}
//                     className={`p-6 hover:bg-gray-750 transition-colors ${
//                       selectedItems.includes(item.idA2A2)
//                         ? "bg-gray-750 border-l-4 border-blue-500"
//                         : ""
//                     }`}
//                   >
//                     <div className="flex items-start space-x-4">
//                       {activeFilter !== "archived" && (
//                         <input
//                           type="checkbox"
//                           checked={selectedItems.includes(Number(item.idA2A2))}
//                           onChange={() => toggleItemSelection(item.idA2A2)}
//                           className="mt-1 w-4 h-4 text-blue-600 bg-gray-700 border-gray-600 rounded focus:ring-blue-500"
//                         />
//                       )}

//                       <div className="flex-1">
//                         <div className="flex items-start justify-between">
//                           <div className="flex-1">
//                             <p className="text-white font-medium text-lg mb-2">
//                               {item.name}
//                             </p>
//                             <p className="text-gray-300 mb-2">
//                               {item.instructions}
//                             </p>
//                             <div className="flex items-center space-x-4 text-sm text-gray-400">
//                               <span className="flex items-center">
//                                 <i className="fas fa-calendar-alt mr-2"></i>
//                                 {new Date(item.CreatedAt).toLocaleDateString(
//                                   "tr-TR",
//                                   {
//                                     year: "numeric",
//                                     month: "short",
//                                     day: "numeric",
//                                     hour: "2-digit",
//                                     minute: "2-digit",
//                                   }
//                                 )}
//                               </span>
//                               <span className="flex items-center">
//                                 <i className="fas fa-hashtag mr-2"></i>
//                                 ID: {item.idA2A2}
//                               </span>
//                               {item.isArchived && (
//                                 <span className="flex items-center text-yellow-400">
//                                   <i className="fas fa-archive mr-2"></i>
//                                   Arşivlendi
//                                 </span>
//                               )}
//                             </div>
//                           </div>

//                           <div className="flex items-center space-x-3 ml-4">
//                             <span
//                               className={`px-3 py-1 rounded text-xs font-medium ${
//                                 !item.isRead
//                                   ? "bg-red-600 text-white"
//                                   : "bg-green-600 text-white"
//                               }`}
//                             >
//                               {!item.isRead ? "Okunmadı" : "Okundu"}
//                             </span>

//                             {activeFilter === "archived" ? (
//                               <button
//                                 onClick={() => restoreFromArchive(item.idA2A2)}
//                                 className="bg-blue-600 hover:bg-blue-700 text-white p-2 rounded transition-colors"
//                                 title="Arşivden çıkar"
//                               >
//                                 <i className="fas fa-undo"></i>
//                               </button>
//                             ) : (
//                               <div className="flex items-center space-x-2">
//                                 {!item.isRead && (
//                                   <button
//                                     onClick={() => markAsRead(item.idA2A2)}
//                                     className="bg-green-600 hover:bg-green-700 text-white p-2 rounded transition-colors"
//                                     title="Okundu işaretle"
//                                   >
//                                     <i className="fas fa-check"></i>
//                                   </button>
//                                 )}
//                                 <button
//                                   onClick={() => archiveItem(item.idA2A2)}
//                                   className="bg-yellow-600 hover:bg-yellow-700 text-white p-2 rounded transition-colors"
//                                   title="Arşivle"
//                                 >
//                                   <i className="fas fa-archive"></i>
//                                 </button>
//                               </div>
//                             )}
//                           </div>
//                         </div>
//                       </div>
//                     </div>
//                   </div>
//                 ))
//               )}
//             </div>
//           </div>
//         </main>
//       </div>
//     </>
//   );
// };

// export default Dashboard;
