import React, { useEffect, useMemo, useState } from 'react';
import {
  Boxes,
  Check,
  CheckCircle2,
  CloudUpload,
  Copy,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileText,
  History,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Lock,
  Newspaper,
  Package,
  Plus,
  RotateCcw,
  Save,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Truck,
  Upload,
  User,
  LayoutDashboard,
  Users,
  HelpCircle,
} from 'lucide-react';
import type {
  AuthUser,
  BulkQuoteReceipt,
  CmsGalleryItem,
  CmsMediaArticle,
  ContactInquiryRecord,
  FarmerServiceRequestRecord,
  FlavourKey,
  OrderReceipt,
  PageRoute,
  Product,
  SiteEditableContent,
  SizeLabel,
} from '../types/dairy';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  signInWithGoogleDrivePopup,
  subscribeAllOrdersForAdminFromFirestore,
  updateOrderDispatchStatusInFirestore,
} from '../lib/firebase';
import { GALLERY_ITEMS, MEDIA_ARTICLES } from '../content/dairyContent';
import { useSiteContent } from '../context/SiteContentContext';
import { PRODUCTS } from '../utils/catalog';
import {
  COOP_STOCK_IMAGE_LIBRARY,
  getBuiltInModuleState,
  getResolvedProducts,
} from '../utils/siteContent';
import { buildApiHeaders, resolveApiUrl, resolveAssetUrl } from '../utils/wpConfig';
import { getCmdRoutePath } from '../utils/routing';
import { downloadCsvFile } from '../utils/csvExport';
import { ResilientImage } from './BrandMark';
import { CpanelModulesPanel } from './CpanelModulesPanel';
import { CpanelWholesalePanel } from './CpanelWholesalePanel';
import { CpanelIntegrationsPanel } from './CpanelIntegrationsPanel';
import { CpanelAuditLogPanel } from './CpanelAuditLogPanel';

interface AdminDispatchPageProps {
  authUser: AuthUser | null;
  sessionToken?: string | null;
  onNavigate: (page: PageRoute) => void;
}

type CpanelTab =
  | 'overview'
  | 'content'
  | 'products'
  | 'wholesale'
  | 'media'
  | 'modules'
  | 'orders'
  | 'farmers'
  | 'inquiries'
  | 'integrations'
  | 'audit'
  | 'backup';
type ContentSubSection = 'home' | 'about' | 'footer';

const PRODUCT_FLAVOUR_OPTIONS: Array<{ value: Exclude<FlavourKey, 'all'>; label: string }> = [
  { value: 'strawberry', label: 'Strawberry' },
  { value: 'vanilla', label: 'Vanilla' },
  { value: 'lemon-biscuit', label: 'Lemon Biscuit' },
  { value: 'passion', label: 'Passion' },
  { value: 'long-life-milk', label: 'Long Life Milk' },
  { value: 'lala-plain', label: 'Lala Plain' },
];

const PRODUCT_SIZE_OPTIONS: Array<{ value: SizeLabel; litres: number }> = [
  { value: '100ml', litres: 0.1 },
  { value: '150ml', litres: 0.15 },
  { value: '250ml', litres: 0.25 },
  { value: '500ml', litres: 0.5 },
  { value: '1L', litres: 1 },
  { value: '2L', litres: 2 },
  { value: '3L', litres: 3 },
  { value: '5L', litres: 5 },
];

function cloneSiteContent(src: SiteEditableContent): SiteEditableContent {
  return JSON.parse(JSON.stringify(src)) as SiteEditableContent;
}

export function AdminDispatchPage({
  authUser,
  sessionToken = null,
  onNavigate,
}: AdminDispatchPageProps) {
  const {
    siteContent,
    applySiteContent,
    saveSiteContent,
    uploadSiteImage,
    resetSiteContent,
  } = useSiteContent();

  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [emailAdminUnlocked, setEmailAdminUnlocked] = useState(false);
  const [unlockedActor, setUnlockedActor] = useState<string>('');
  const [passcode, setPasscode] = useState('');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [cmdLinkCopied, setCmdLinkCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [firestoreOrders, setFirestoreOrders] = useState<OrderReceipt[]>([]);

  const [activeTab, setActiveTab] = useState<CpanelTab>('content');
  const [contentSection, setContentSection] = useState<ContentSubSection>('home');
  const [draft, setDraft] = useState<SiteEditableContent>(() => cloneSiteContent(siteContent));
  const [isDirty, setIsDirty] = useState(false);
  const [savingCms, setSavingCms] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  // Image Uploader & Picker State
  const [uploadLabel, setUploadLabel] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [pickerTarget, setPickerTarget] = useState<{
    label: string;
    onSelect: (url: string) => void;
  } | null>(null);

  // New Gallery Item Form
  const [newGalleryTitle, setNewGalleryTitle] = useState('');
  const [newGalleryCategory, setNewGalleryCategory] = useState('Cooperative Events');
  const [newGalleryCaption, setNewGalleryCaption] = useState('');
  const [newGalleryImage, setNewGalleryImage] = useState(COOP_STOCK_IMAGE_LIBRARY[0].url);
  const [editingGalleryId, setEditingGalleryId] = useState<string | null>(null);

  // New Media Article Form
  const [newArticleTitle, setNewArticleTitle] = useState('');
  const [newArticleCategory, setNewArticleCategory] = useState('Cooperative News');
  const [newArticleDate, setNewArticleDate] = useState(() =>
    new Date().toLocaleDateString('en-KE', { year: 'numeric', month: 'long', day: 'numeric' })
  );
  const [newArticleSummary, setNewArticleSummary] = useState('');
  const [newArticleBody, setNewArticleBody] = useState('');
  const [newArticleImage, setNewArticleImage] = useState(COOP_STOCK_IMAGE_LIBRARY[3].url);
  const [editingArticleId, setEditingArticleId] = useState<string | null>(null);

  // Inline Delete Confirmation State (no window.confirm)
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  // Shop Products Form & Filter State
  const [productSearch, setProductSearch] = useState('');
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodBrand, setProdBrand] = useState<Product['brand']>('Relish');
  const [prodFlavour, setProdFlavour] = useState<Exclude<FlavourKey, 'all'>>('vanilla');
  const [prodFlavourLabel, setProdFlavourLabel] = useState('Vanilla');
  const [prodSize, setProdSize] = useState<SizeLabel>('500ml');
  const [prodLitres, setProdLitres] = useState('0.5');
  const [prodPriceKes, setProdPriceKes] = useState('90');
  const [prodShowcaseOrder, setProdShowcaseOrder] = useState('');
  const [prodImage, setProdImage] = useState(COOP_STOCK_IMAGE_LIBRARY[13].url);
  const [prodDescription, setProdDescription] = useState('');

  // Restore Drawers
  const [showDeletedProducts, setShowDeletedProducts] = useState(false);
  const [showDeletedGallery, setShowDeletedGallery] = useState(false);
  const [showDeletedMedia, setShowDeletedMedia] = useState(false);

  const [overview, setOverview] = useState<{
    orders: OrderReceipt[];
    quotes: BulkQuoteReceipt[];
    farmerRequests: FarmerServiceRequestRecord[];
    inquiries: ContactInquiryRecord[];
    newsletterCount: number;
  } | null>(null);

  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [driveUploading, setDriveUploading] = useState(false);
  const [driveMessage, setDriveMessage] = useState('');

  const currentUserEmail = (authUser?.email || auth.currentUser?.email || '').trim().toLowerCase();
  const isSoloAdminEmail = currentUserEmail === BOOTSTRAPPED_ADMIN_EMAIL;
  const isUnlocked = Boolean(adminToken || emailAdminUnlocked);

  const mutationAuth = useMemo(
    () => ({ adminToken, sessionToken }),
    [adminToken, sessionToken]
  );

  const combinedImageLibrary = useMemo(() => {
    const uploads = (draft.uploadedImages ?? []).map((u) => ({
      id: u.id,
      label: u.label,
      url: u.url,
      isUploaded: true,
    }));
    const stock = COOP_STOCK_IMAGE_LIBRARY.map((s, idx) => ({
      id: `stock-${idx}`,
      label: s.label,
      url: s.url,
      isUploaded: false,
    }));
    return [...uploads, ...stock];
  }, [draft.uploadedImages]);

  useEffect(() => {
    if (!isDirty) {
      setDraft(cloneSiteContent(siteContent));
    }
  }, [siteContent, isDirty]);

  const buildAdminFetchHeaders = React.useCallback(
    (extra: Record<string, string> = {}) => {
      const headers: Record<string, string> = { ...extra };
      if (adminToken) headers['x-admin-token'] = adminToken;
      if (sessionToken) headers['Authorization'] = `Bearer ${sessionToken}`;
      return buildApiHeaders(headers);
    },
    [adminToken, sessionToken]
  );

  const fetchOverview = React.useCallback(
    async (explicitToken?: string | null) => {
      try {
        const headers: Record<string, string> = {};
        if (explicitToken ?? adminToken) {
          headers['x-admin-token'] = (explicitToken ?? adminToken)!;
        }
        if (sessionToken) {
          headers['Authorization'] = `Bearer ${sessionToken}`;
        }
        const res = await fetch(resolveApiUrl('/api/admin/overview'), {
          credentials: 'same-origin',
          headers: buildApiHeaders(headers),
        });
        if (!res.ok) {
          if (res.status === 403) {
            setAdminToken(null);
            setEmailAdminUnlocked(false);
          }
          return;
        }
        const data = await res.json();
        setOverview(data);
      } catch {
        // ignore
      }
    },
    [adminToken, sessionToken]
  );

  const checkAdminStatus = React.useCallback(async () => {
    try {
      const headers: Record<string, string> = {};
      if (sessionToken) headers['Authorization'] = `Bearer ${sessionToken}`;
      const res = await fetch(resolveApiUrl('/api/admin/status'), {
        credentials: 'same-origin',
        headers: buildApiHeaders(headers),
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        authenticated?: boolean;
        actor?: string;
        needsSetup?: boolean;
      };
      setNeedsSetup(Boolean(data.needsSetup));
      if (data.authenticated) {
        setEmailAdminUnlocked(true);
        setUnlockedActor(data.actor || 'authorized-admin');
      } else {
        setEmailAdminUnlocked(false);
        setUnlockedActor('');
      }
    } catch {
      // ignore network error during background status check
    }
  }, [sessionToken]);

  useEffect(() => {
    void checkAdminStatus();
  }, [checkAdminStatus, authUser?.email]);

  useEffect(() => {
    return () => {
      setPasscode('');
    };
  }, []);

  useEffect(() => {
    if (isUnlocked) {
      void fetchOverview(adminToken);
    }
  }, [isUnlocked, adminToken, fetchOverview]);

  useEffect(() => {
    if (!isSoloAdminEmail || !auth.currentUser?.emailVerified) return;
    let unsubscribe: (() => void) | undefined;
    try {
      unsubscribe = subscribeAllOrdersForAdminFromFirestore((orders) => {
        setFirestoreOrders(orders);
      });
    } catch {
      // Non-fatal if Firestore rules are unconfigured
    }
    return () => {
      unsubscribe?.();
    };
  }, [isSoloAdminEmail, authUser?.email]);

  const mergedOrders = React.useMemo(() => {
    const byOrderNum = new Map<string, OrderReceipt>();
    for (const ord of firestoreOrders) {
      byOrderNum.set(ord.orderNumber, ord);
    }
    for (const ord of overview?.orders ?? []) {
      byOrderNum.set(ord.orderNumber, ord);
    }
    return Array.from(byOrderNum.values());
  }, [overview?.orders, firestoreOrders]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) {
      setError('Enter the Site cPanel passcode.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const endpoint = needsSetup ? '/api/admin/claim' : '/api/admin/login';
      const res = await fetch(resolveApiUrl(endpoint), {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildApiHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ passcode: passcode.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.adminToken) {
        setPasscode('');
        setError(data.error ?? 'Authentication failed.');
        return;
      }
      setAdminToken(data.adminToken);
      setUnlockedActor(data.actor || 'dispatch-staff');
      setPasscode('');
      setNeedsSetup(false);
      setSuccessMsg('Site cPanel unlocked cleanly.');
      void fetchOverview(data.adminToken);
    } catch {
      setError('Network error during cPanel sign in.');
    } finally {
      setLoading(false);
    }
  };

  const commitSiteContent = async (
    nextContent: SiteEditableContent,
    message = 'Changes saved and published live across the website.'
  ) => {
    setError('');
    setSuccessMsg('');
    setSavingCms(true);
    const res = await saveSiteContent(nextContent, mutationAuth);
    setSavingCms(false);
    if (!res.ok || !res.content) {
      setError(res.error ?? 'Unable to save Site cPanel updates.');
      return false;
    }
    setDraft(cloneSiteContent(res.content));
    setIsDirty(false);
    setSuccessMsg(
      res.writtenToCode ? `${message} Written to site source code.` : message
    );
    return true;
  };

  const handleResetDefaults = async () => {
    setError('');
    setSuccessMsg('');
    setSavingCms(true);
    const res = await resetSiteContent(mutationAuth);
    setSavingCms(false);
    setConfirmResetOpen(false);
    if (!res.ok || !res.content) {
      setError(res.error ?? 'Failed to restore defaults.');
      return;
    }
    setDraft(cloneSiteContent(res.content));
    setIsDirty(false);
    setSuccessMsg(
      res.writtenToCode
        ? 'Restored default Limuru Dairy copy and synced source code while keeping uploaded images.'
        : 'Restored default Limuru Dairy copy while keeping uploaded images.'
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Please choose an image smaller than 5 MB.');
      return;
    }
    setError('');
    setSuccessMsg('');
    setUploadingImage(true);
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      const cleanName =
        uploadLabel.trim() || file.name.replace(/\.[^.]+$/, '') || 'Uploaded Photo';
      const result = await uploadSiteImage(dataUrl, cleanName, mutationAuth);
      setUploadingImage(false);
      if (!result.ok || !result.image) {
        setError(result.error ?? 'Image upload failed.');
        return;
      }
      setUploadLabel('');
      setDraft((prev) => ({
        ...prev,
        uploadedImages: result.uploadedImages ?? [result.image!, ...(prev.uploadedImages ?? [])],
      }));
      setSuccessMsg(`Uploaded "${result.image.label}" (${result.image.url}).`);
    };
    reader.onerror = () => {
      setUploadingImage(false);
      setError('Unable to read image file.');
    };
    reader.readAsDataURL(file);
  };

  const handleCopyUrl = (url: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(url);
      setCopiedUrl(url);
      window.setTimeout(() => setCopiedUrl((curr) => (curr === url ? null : curr)), 1600);
    }
  };

  const handleSaveGalleryItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGalleryTitle.trim() || !newGalleryImage.trim()) {
      setError('Gallery item requires both a title and an image.');
      return;
    }
    let nextItems: CmsGalleryItem[];
    if (editingGalleryId) {
      nextItems = draft.galleryItems.map((item) =>
        item.id === editingGalleryId
          ? {
              ...item,
              title: newGalleryTitle.trim(),
              category: newGalleryCategory.trim() || 'Cooperative Events',
              caption: newGalleryCaption.trim(),
              image: newGalleryImage.trim(),
            }
          : item
      );
    } else {
      const created: CmsGalleryItem = {
        id: `gal-${Date.now()}`,
        title: newGalleryTitle.trim(),
        category: newGalleryCategory.trim() || 'Cooperative Events',
        caption: newGalleryCaption.trim() || newGalleryTitle.trim(),
        image: newGalleryImage.trim(),
        visible: true,
        isCustom: true,
      };
      nextItems = [created, ...draft.galleryItems];
    }
    const ok = await commitSiteContent(
      { ...draft, galleryItems: nextItems },
      editingGalleryId ? 'Gallery photo updated.' : 'New photo added to Gallery!'
    );
    if (ok) {
      setEditingGalleryId(null);
      setNewGalleryTitle('');
      setNewGalleryCaption('');
    }
  };

  const handleSaveMediaArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newArticleTitle.trim() || !newArticleSummary.trim()) {
      setError('Article title and summary are required.');
      return;
    }
    const paragraphs = newArticleBody
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
    const cleanBody = paragraphs.length > 0 ? paragraphs : [newArticleSummary.trim()];

    let nextArticles: CmsMediaArticle[];
    if (editingArticleId) {
      nextArticles = draft.mediaArticles.map((art) =>
        art.id === editingArticleId
          ? {
              ...art,
              title: newArticleTitle.trim(),
              category: newArticleCategory.trim() || 'Cooperative News',
              date: newArticleDate.trim() || 'Today',
              summary: newArticleSummary.trim(),
              body: cleanBody,
              image: newArticleImage.trim() || art.image,
            }
          : art
      );
    } else {
      const created: CmsMediaArticle = {
        id: `media-${Date.now()}`,
        title: newArticleTitle.trim(),
        category: newArticleCategory.trim() || 'Cooperative News',
        date: newArticleDate.trim() || 'Today',
        summary: newArticleSummary.trim(),
        body: cleanBody,
        image: newArticleImage.trim() || COOP_STOCK_IMAGE_LIBRARY[3].url,
        visible: true,
        isCustom: true,
      };
      nextArticles = [created, ...draft.mediaArticles];
    }

    const ok = await commitSiteContent(
      { ...draft, mediaArticles: nextArticles },
      editingArticleId ? 'Media article updated.' : 'New article published to Media Centre!'
    );
    if (ok) {
      setEditingArticleId(null);
      setNewArticleTitle('');
      setNewArticleSummary('');
      setNewArticleBody('');
    }
  };

  const handleGoogleDriveBackup = async () => {
    if (!overview) return;
    setDriveUploading(true);
    setDriveMessage('');
    try {
      let token = googleAccessToken;
      if (!token) {
        const result = await signInWithGoogleDrivePopup();
        if (!result || !result.accessToken) {
          setDriveMessage('Google sign-in required to access Google Drive.');
          setDriveUploading(false);
          return;
        }
        token = result.accessToken;
        setGoogleAccessToken(token);
      }

      const backupFileName = `limuru-dairy-coop-backup-${new Date().toISOString().slice(0, 10)}.json`;
      const metadata = { name: backupFileName, mimeType: 'application/json' };
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
      form.append(
        'file',
        new Blob([JSON.stringify({ ...overview, siteContent }, null, 2)], {
          type: 'application/json',
        })
      );

      const res = await fetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        }
      );

      if (!res.ok) throw new Error('Google Drive API upload failed.');
      const fileData = await res.json();
      setDriveMessage(
        `Backed up store data & Site cPanel content to Google Drive as "${backupFileName}" (ID: ${fileData.id}).`
      );
    } catch (err) {
      setDriveMessage(err instanceof Error ? err.message : 'Google Drive backup failed.');
    } finally {
      setDriveUploading(false);
    }
  };

  const handleCreateSecretsConfigInDrive = async () => {
    setDriveUploading(true);
    setDriveMessage('');
    try {
      let token = googleAccessToken;
      if (!token) {
        const result = await signInWithGoogleDrivePopup();
        if (!result || !result.accessToken) {
          setDriveMessage('Google sign-in required to access Google Drive.');
          setDriveUploading(false);
          return;
        }
        token = result.accessToken;
        setGoogleAccessToken(token);
      }

      const envConfigContent = [
        `# Limuru Dairy Co-operative Society - Server Secrets Template`,
        `# Solo Admin Email: ${BOOTSTRAPPED_ADMIN_EMAIL}`,
        `# Set these ONLY in your server deployment environment variables.`,
        ``,
        `ADMIN_PASSCODE=__SET_IN_SERVER_ENV__`,
        `ADMIN_EMAILS=${BOOTSTRAPPED_ADMIN_EMAIL}`,
        `MPESA_ENV=production`,
        `MPESA_CONSUMER_KEY=__SET_IN_SERVER_ENV__`,
        `MPESA_CONSUMER_SECRET=__SET_IN_SERVER_ENV__`,
        `MPESA_SHORTCODE=__SET_IN_SERVER_ENV__`,
        `MPESA_PASSKEY=__SET_IN_SERVER_ENV__`,
        `MPESA_TRANSACTION_TYPE=CustomerBuyGoodsOnline`,
        `MPESA_TILL_NUMBER=__SET_IN_SERVER_ENV__`,
      ].join('\n');

      const fileName = 'Limuru_Dairy_Secrets_Template.env';
      const metadata = { name: fileName, mimeType: 'text/plain' };
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
      form.append('file', new Blob([envConfigContent], { type: 'text/plain' }));

      const res = await fetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: form,
        }
      );

      if (!res.ok) throw new Error('Google Drive API upload failed.');
      const fileData = await res.json();
      setDriveMessage(
        `Created server secrets checklist "${fileName}" in Google Drive (ID: ${fileData.id}).`
      );
    } catch (err) {
      setDriveMessage(
        err instanceof Error ? err.message : 'Creating secrets template in Google Drive failed.'
      );
    } finally {
      setDriveUploading(false);
    }
  };

  const handleOrderStatusUpdate = async (orderNumber: string, status: OrderReceipt['status']) => {
    if (!isUnlocked) return;
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/orders/${orderNumber}/status`), {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: buildAdminFetchHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          notificationEvents?: Array<{ channel: string; status: string }>;
        };
        const sentChannels = (data.notificationEvents ?? [])
          .filter((ev) => ev.status === 'sent')
          .map((ev) => ev.channel.toUpperCase());
        setSuccessMsg(
          sentChannels.length > 0
            ? `Order #${orderNumber} updated to "${status}". Automated alert sent via ${sentChannels.join(' & ')}.`
            : `Order #${orderNumber} updated to "${status}".`
        );
        if (auth.currentUser?.emailVerified && status) {
          void updateOrderDispatchStatusInFirestore(orderNumber, status).catch(() => {});
        }
        void fetchOverview(adminToken);
      }
    } catch {
      // ignore
    }
  };

  const handleFarmerRequestStatusUpdate = async (
    requestId: string,
    status: FarmerServiceRequestRecord['status']
  ) => {
    if (!isUnlocked) return;
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/farmer-requests/${requestId}/status`), {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: buildAdminFetchHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setSuccessMsg(`Farmer request #${requestId} updated to "${status}".`);
        void fetchOverview(adminToken);
      }
    } catch {
      // ignore
    }
  };

  const handleInquiryStatusUpdate = async (
    inquiryId: string,
    status: ContactInquiryRecord['status']
  ) => {
    if (!isUnlocked) return;
    try {
      const res = await fetch(resolveApiUrl(`/api/admin/inquiries/${inquiryId}/status`), {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: buildAdminFetchHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setSuccessMsg(`Inquiry #${inquiryId} marked as "${status}".`);
        void fetchOverview(adminToken);
      }
    } catch {
      // ignore
    }
  };

  const handleDeleteOrder = async (orderNumber: string) => {
    if (!isUnlocked) return;
    setError('');
    try {
      const res = await fetch(
        resolveApiUrl(`/api/admin/orders/${encodeURIComponent(orderNumber)}`),
        {
          method: 'DELETE',
          credentials: 'same-origin',
          headers: buildAdminFetchHeaders(),
        }
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Unable to delete order.');
        return;
      }
      setConfirmDeleteKey(null);
      setSuccessMsg(`Order #${orderNumber} permanently deleted.`);
      void fetchOverview(adminToken);
    } catch {
      setError('Network error while deleting order.');
    }
  };

  const handleDeleteQuote = async (quoteNumber: string) => {
    if (!isUnlocked) return;
    setError('');
    try {
      const res = await fetch(
        resolveApiUrl(`/api/admin/quotes/${encodeURIComponent(quoteNumber)}`),
        {
          method: 'DELETE',
          credentials: 'same-origin',
          headers: buildAdminFetchHeaders(),
        }
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Unable to delete wholesale quote.');
        return;
      }
      setConfirmDeleteKey(null);
      setSuccessMsg(`Wholesale quote #${quoteNumber} permanently deleted.`);
      void fetchOverview(adminToken);
    } catch {
      setError('Network error while deleting wholesale quote.');
    }
  };

  const handleDeleteFarmerRequest = async (requestId: string) => {
    if (!isUnlocked) return;
    setError('');
    try {
      const res = await fetch(
        resolveApiUrl(`/api/admin/farmer-requests/${encodeURIComponent(requestId)}`),
        {
          method: 'DELETE',
          credentials: 'same-origin',
          headers: buildAdminFetchHeaders(),
        }
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Unable to delete farmer request.');
        return;
      }
      setConfirmDeleteKey(null);
      setSuccessMsg(`Farmer request #${requestId} deleted.`);
      void fetchOverview(adminToken);
    } catch {
      setError('Network error while deleting farmer request.');
    }
  };

  const handleDeleteInquiry = async (inquiryId: string) => {
    if (!isUnlocked) return;
    setError('');
    try {
      const res = await fetch(
        resolveApiUrl(`/api/admin/inquiries/${encodeURIComponent(inquiryId)}`),
        {
          method: 'DELETE',
          credentials: 'same-origin',
          headers: buildAdminFetchHeaders(),
        }
      );
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? 'Unable to delete inquiry.');
        return;
      }
      setConfirmDeleteKey(null);
      setSuccessMsg(`Inquiry #${inquiryId} deleted.`);
      void fetchOverview(adminToken);
    } catch {
      setError('Network error while deleting inquiry.');
    }
  };

  const handleDeleteUploadedImage = async (uploadId: string, label: string) => {
    if (!isUnlocked) return;
    setError('');
    try {
      const res = await fetch(
        resolveApiUrl(`/api/admin/uploads/${encodeURIComponent(uploadId)}`),
        {
          method: 'DELETE',
          credentials: 'same-origin',
          headers: buildAdminFetchHeaders(),
        }
      );
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        content?: SiteEditableContent;
        error?: string;
      };
      if (!res.ok || !data.content) {
        setError(data.error ?? 'Unable to delete uploaded image.');
        return;
      }
      setConfirmDeleteKey(null);
      applySiteContent(data.content);
      setDraft((prev) => ({ ...prev, uploadedImages: data.content!.uploadedImages }));
      setSuccessMsg(`Deleted uploaded image "${label}".`);
    } catch {
      setError('Network error while deleting uploaded image.');
    }
  };

  const resetProductForm = () => {
    setEditingProductId(null);
    setProdName('');
    setProdBrand('Relish');
    setProdFlavour('vanilla');
    setProdFlavourLabel('Vanilla');
    setProdSize('500ml');
    setProdLitres('0.5');
    setProdPriceKes('90');
    setProdShowcaseOrder('');
    setProdImage(COOP_STOCK_IMAGE_LIBRARY[13].url);
    setProdDescription('');
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const cleanName = prodName.trim();
    const priceNum = Math.round(Number(prodPriceKes));
    const litresNum = Number(prodLitres);
    if (!cleanName || !Number.isFinite(priceNum) || priceNum < 1) {
      setError('Enter a valid product name and price (KES 1 or more).');
      return;
    }
    if (!prodImage.trim()) {
      setError('Please enter or pick a product image URL.');
      return;
    }
    const showcaseNum = prodShowcaseOrder.trim()
      ? Math.min(99, Math.max(1, Math.round(Number(prodShowcaseOrder))))
      : undefined;

    const currentProducts = getResolvedProducts(draft);
    let nextProducts: Product[];
    if (editingProductId) {
      nextProducts = currentProducts.map((p) =>
        p.id === editingProductId
          ? {
              ...p,
              name: cleanName,
              brand: prodBrand,
              flavour: prodFlavour,
              flavourLabel: prodFlavourLabel.trim() || prodFlavour,
              size: prodSize,
              litres: Number.isFinite(litresNum) && litresNum > 0 ? litresNum : p.litres,
              priceKes: priceNum,
              image: prodImage.trim(),
              description: prodDescription.trim() || p.description,
              showcaseOrder: showcaseNum,
            }
          : p
      );
    } else {
      const slugBase = cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 32);
      const newId = `${slugBase || 'product'}-${Date.now().toString(36).slice(-4)}`;
      const created: Product = {
        id: newId,
        name: cleanName,
        brand: prodBrand,
        flavour: prodFlavour,
        flavourLabel:
          prodFlavourLabel.trim() ||
          PRODUCT_FLAVOUR_OPTIONS.find((f) => f.value === prodFlavour)?.label ||
          prodFlavour,
        size: prodSize,
        litres: Number.isFinite(litresNum) && litresNum > 0 ? litresNum : 0.5,
        priceKes: priceNum,
        image: prodImage.trim(),
        description:
          prodDescription.trim() ||
          'Fresh highland dairy from Limuru Dairy Farmers’ Co-operative Society.',
        ...(showcaseNum !== undefined ? { showcaseOrder: showcaseNum } : {}),
        visible: true,
        isCustom: true,
      };
      nextProducts = [created, ...currentProducts];
    }

    const ok = await commitSiteContent(
      { ...draft, products: nextProducts },
      editingProductId ? 'Product updated across the live shop!' : 'New product added to the shop!'
    );
    if (ok) {
      resetProductForm();
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    const currentProducts = getResolvedProducts(draft);
    const nextProducts = currentProducts.filter((p) => p.id !== product.id);
    const isBuiltIn = PRODUCTS.some((p) => p.id === product.id);
    const nextDeletedIds = isBuiltIn
      ? Array.from(new Set([...(draft.deletedProductIds ?? []), product.id]))
      : draft.deletedProductIds ?? [];
    setConfirmDeleteKey(null);
    if (editingProductId === product.id) resetProductForm();
    await commitSiteContent(
      { ...draft, products: nextProducts, deletedProductIds: nextDeletedIds },
      `Removed "${product.name} (${product.size})" from the shop.`
    );
  };

  const handleRestoreProduct = async (productId: string) => {
    const builtIn = PRODUCTS.find((p) => p.id === productId);
    if (!builtIn) return;
    const currentProducts = getResolvedProducts(draft);
    const nextDeletedIds = (draft.deletedProductIds ?? []).filter((id) => id !== productId);
    const nextProducts = currentProducts.some((p) => p.id === productId)
      ? currentProducts
      : [...currentProducts, { ...builtIn, visible: true, isCustom: false }];
    await commitSiteContent(
      { ...draft, products: nextProducts, deletedProductIds: nextDeletedIds },
      `Restored "${builtIn.name} (${builtIn.size})" to the shop.`
    );
  };

  const handleDeleteGalleryItem = async (item: CmsGalleryItem) => {
    const nextGallery = draft.galleryItems.filter((g) => g.id !== item.id);
    const isBuiltIn = GALLERY_ITEMS.some((g) => g.id === item.id);
    const nextDeletedIds = isBuiltIn
      ? Array.from(new Set([...(draft.deletedGalleryIds ?? []), item.id]))
      : draft.deletedGalleryIds ?? [];
    setConfirmDeleteKey(null);
    if (editingGalleryId === item.id) {
      setEditingGalleryId(null);
      setNewGalleryTitle('');
      setNewGalleryCaption('');
    }
    await commitSiteContent(
      { ...draft, galleryItems: nextGallery, deletedGalleryIds: nextDeletedIds },
      `Removed "${item.title}" from Gallery.`
    );
  };

  const handleRestoreGalleryItem = async (galleryId: string) => {
    const builtIn = GALLERY_ITEMS.find((g) => g.id === galleryId);
    if (!builtIn) return;
    const nextDeletedIds = (draft.deletedGalleryIds ?? []).filter((id) => id !== galleryId);
    const restored: CmsGalleryItem = {
      id: builtIn.id,
      title: builtIn.title,
      category: builtIn.category,
      image: builtIn.image,
      caption: builtIn.caption,
      visible: true,
      isCustom: false,
    };
    const nextGallery = draft.galleryItems.some((g) => g.id === galleryId)
      ? draft.galleryItems
      : [...draft.galleryItems, restored];
    await commitSiteContent(
      { ...draft, galleryItems: nextGallery, deletedGalleryIds: nextDeletedIds },
      `Restored "${builtIn.title}" to Gallery.`
    );
  };

  const handleDeleteMediaArticle = async (art: CmsMediaArticle) => {
    const nextMedia = draft.mediaArticles.filter((a) => a.id !== art.id);
    const isBuiltIn = MEDIA_ARTICLES.some((m) => m.id === art.id);
    const nextDeletedIds = isBuiltIn
      ? Array.from(new Set([...(draft.deletedMediaIds ?? []), art.id]))
      : draft.deletedMediaIds ?? [];
    setConfirmDeleteKey(null);
    if (editingArticleId === art.id) {
      setEditingArticleId(null);
      setNewArticleTitle('');
      setNewArticleSummary('');
      setNewArticleBody('');
    }
    await commitSiteContent(
      { ...draft, mediaArticles: nextMedia, deletedMediaIds: nextDeletedIds },
      `Removed "${art.title}" from Media Centre.`
    );
  };

  const handleRestoreMediaArticle = async (mediaId: string) => {
    const builtIn = MEDIA_ARTICLES.find((m) => m.id === mediaId);
    if (!builtIn) return;
    const nextDeletedIds = (draft.deletedMediaIds ?? []).filter((id) => id !== mediaId);
    const restored: CmsMediaArticle = {
      id: builtIn.id,
      date: builtIn.date,
      category: builtIn.category,
      title: builtIn.title,
      summary: builtIn.summary,
      body: [...builtIn.body],
      image: builtIn.image,
      visible: true,
      isCustom: false,
    };
    const nextMedia = draft.mediaArticles.some((a) => a.id === mediaId)
      ? draft.mediaArticles
      : [...draft.mediaArticles, restored];
    await commitSiteContent(
      { ...draft, mediaArticles: nextMedia, deletedMediaIds: nextDeletedIds },
      `Restored "${builtIn.title}" to Media Centre.`
    );
  };

  const updateDraftHome = (patch: Partial<SiteEditableContent['home']>) => {
    setDraft((prev) => ({ ...prev, home: { ...prev.home, ...patch } }));
    setIsDirty(true);
  };

  const updateDraftAbout = (patch: Partial<SiteEditableContent['about']>) => {
    setDraft((prev) => ({ ...prev, about: { ...prev.about, ...patch } }));
    setIsDirty(true);
  };

  const updateDraftFooter = (patch: Partial<SiteEditableContent['footer']>) => {
    setDraft((prev) => ({ ...prev, footer: { ...prev.footer, ...patch } }));
    setIsDirty(true);
  };

  return (
    <div data-testid="admin-dispatch-page" className="animate-page-in min-h-screen bg-[#eef8fe] py-8 sm:py-10">
      <div className="site-container max-w-6xl space-y-6">
        {/* Header Bar */}
        <div className="bg-white border border-[#c3e8fb] rounded-2xl p-5 sm:p-7 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 bg-[#0d2433] text-[#8fd5f7] flex items-center justify-center rounded-xl shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#0a74b5]">
                Private Site cPanel &amp; CMD Console · Maziwa House
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#0d2433] mt-0.5">
                Site cPanel, CMD &amp; Dispatch Admin
              </h1>
              {isUnlocked && unlockedActor && (
                <div className="text-xs text-[#0d2433]/65 mt-0.5">
                  Unlocked as <strong>{unlockedActor}</strong>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isUnlocked && (
              <>
                <button
                  type="button"
                  data-testid="cpanel-copy-cmd-link-btn"
                  onClick={() => {
                    const liveUrl = `${window.location.origin}${getCmdRoutePath()}`;
                    if (navigator.clipboard?.writeText) {
                      void navigator.clipboard.writeText(liveUrl);
                    }
                    setCmdLinkCopied(true);
                    setSuccessMsg(`Private CMD link copied: ${getCmdRoutePath()}`);
                    window.setTimeout(() => setCmdLinkCopied(false), 2200);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 bg-white hover:bg-[#eef8fe] text-[#0a74b5] border border-[#c3e8fb] text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
                >
                  {cmdLinkCopied ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>{cmdLinkCopied ? 'Copied!' : 'Copy CMD Link'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAdminToken(null);
                    setEmailAdminUnlocked(false);
                    setUnlockedActor('');
                    setPasscode('');
                    setOverview(null);
                    setError('');
                    setSuccessMsg('');
                  }}
                  className="rounded-xl px-4 py-2.5 bg-[#0d2433] hover:bg-[#0a74b5] text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
                >
                  Lock cPanel
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="rounded-xl px-4 py-2.5 bg-[#eef8fe] hover:bg-[#dff1fb] text-[#0d2433] border border-[#c3e8fb] text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
            >
              ← Back to Website
            </button>
          </div>
        </div>

        {/* Auth Gate */}
        {!isUnlocked ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 bg-white border border-[#c3e8fb] p-6 sm:p-8 shadow-sm space-y-5 rounded-2xl">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-[#eef8fe] border border-[#c3e8fb] flex items-center justify-center text-[#0a74b5] rounded-xl shrink-0">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-[#0d2433]">
                    {needsSetup ? 'Create Site cPanel Passcode' : 'Unlock Site cPanel & Dispatch'}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#0d2433]/70 mt-1 leading-relaxed">
                    {needsSetup
                      ? 'Set a staff passcode (minimum 8 characters) to unlock live editing for website text, General Manager profile details, photos, custom page modules, and order dispatches.'
                      : 'Enter your staff cPanel passcode to edit page text, upload photos, add page modules, and manage order dispatches.'}
                  </p>
                </div>
              </div>

              <form onSubmit={handleAdminLogin} className="space-y-4">
                <div>
                  <label
                    htmlFor="cpanel-passcode-input"
                    className="block text-xs font-semibold text-[#0d2433] mb-1.5"
                  >
                    {needsSetup ? 'New cPanel Passcode (≥ 8 characters)' : 'Staff cPanel Passcode'}
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#0a74b5] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="cpanel-passcode-input"
                      data-testid="cpanel-passcode-input"
                      type="password"
                      autoComplete={needsSetup ? 'new-password' : 'current-password'}
                      spellCheck={false}
                      autoCapitalize="off"
                      autoCorrect="off"
                      minLength={needsSetup ? 8 : undefined}
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      placeholder={needsSetup ? 'Create cPanel passcode...' : 'Enter cPanel passcode...'}
                      className="w-full rounded-xl pl-10 pr-3.5 py-2.5 text-sm bg-[#eef8fe]/60 border border-[#c3e8fb] text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                    />
                  </div>
                </div>

                {error && (
                  <p className="text-xs font-semibold text-[#991b1b] flex items-center gap-1.5" role="alert">
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </p>
                )}

                <button
                  type="submit"
                  data-testid="cpanel-unlock-btn"
                  disabled={loading}
                  className="btn-shine rounded-xl w-full py-3 bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {loading
                    ? 'Verifying...'
                    : needsSetup
                      ? 'Set Passcode & Open cPanel'
                      : 'Open Site cPanel'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-5 bg-white border border-[#c3e8fb] p-6 rounded-2xl shadow-sm space-y-4">
              <div className="text-xs font-bold uppercase tracking-[0.16em] text-[#0a74b5]">
                Authorized Owner Access
              </div>
              <p className="text-xs text-[#0d2433]/75 leading-relaxed">
                Session: <strong>{currentUserEmail ? 'Signed in' : 'Guest'}</strong>. Authorized
                administrators can unlock via their verified My Orders Email OTP session or the
                staff passcode. Google sign-in below connects Cloud Backup after unlocking.
              </p>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  void signInWithGoogleDrivePopup().then((res) => {
                    if (res?.accessToken) {
                      setGoogleAccessToken(res.accessToken);
                      void checkAdminStatus();
                      setSuccessMsg('');
                      setError(
                        'Google account connected for Cloud Backup. To unlock the console, enter your staff passcode or verify via My Orders Email OTP.'
                      );
                    }
                  });
                }}
                className="w-full rounded-xl inline-flex items-center justify-center gap-2 bg-[#0d2433] hover:bg-[#0a74b5] text-white text-xs font-bold uppercase tracking-wider px-4 py-3 cursor-pointer transition-colors"
              >
                <User className="w-4 h-4 text-[#8fd5f7]" />
                <span>Connect Authorized Google Account</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Global Status Messages */}
            {error && (
              <div className="bg-[#fef2f2] border border-[#fecaca] rounded-xl p-3.5 text-xs font-semibold text-[#991b1b] flex items-center gap-2" role="alert">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            {successMsg && (
              <div className="bg-[#f0fdf4] border border-[#bbf7d0] rounded-xl p-3.5 text-xs font-semibold text-[#15803d] flex items-center gap-2" role="status">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* cPanel Navigation Tabs */}
            <div
              role="tablist"
              aria-label="Site cPanel sections"
              className="bg-white border border-[#c3e8fb] rounded-2xl p-2 shadow-sm flex flex-wrap gap-1.5"
            >
              {(
                [
                  { id: 'overview', label: 'Dashboard & Stats', icon: LayoutDashboard },
                  { id: 'content', label: 'Pages & Text', icon: FileText },
                  { id: 'products', label: 'Shop Products', icon: Package },
                  { id: 'wholesale', label: 'Wholesale & Bundles', icon: Boxes },
                  { id: 'media', label: 'Images, Gallery & Media', icon: ImageIcon },
                  { id: 'modules', label: 'Page Modules', icon: Layers },
                  { id: 'orders', label: 'Orders & Quotes', icon: Truck },
                  { id: 'farmers', label: 'Farmer Requests', icon: Users },
                  { id: 'inquiries', label: 'Contact Inquiries', icon: HelpCircle },
                  { id: 'integrations', label: 'M-Pesa & Keys', icon: KeyRound },
                  { id: 'audit', label: 'Audit Log', icon: History },
                  { id: 'backup', label: 'Cloud Backup', icon: CloudUpload },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = activeTab === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    data-testid={`cpanel-tab-${id}`}
                    onClick={() => setActiveTab(id)}
                    className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0d2433] text-white shadow-sm'
                        : 'bg-[#eef8fe]/70 text-[#0d2433] hover:bg-[#dff1fb]'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-[#8fd5f7]' : 'text-[#0a74b5]'}`} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            {/* TAB 0: OVERVIEW DASHBOARD */}
            {activeTab === 'overview' && (
              <div className="space-y-6">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                  <div className="bg-white border border-[#c3e8fb] p-5 rounded-2xl shadow-sm">
                    <div className="text-2xl font-black text-[#0a74b5] tabular-nums">
                      {mergedOrders.length}
                    </div>
                    <div className="text-xs font-bold text-[#0d2433] mt-1">Orders Logged</div>
                  </div>
                  <div className="bg-white border border-[#c3e8fb] p-5 rounded-2xl shadow-sm">
                    <div className="text-2xl font-black text-[#0a74b5] tabular-nums">
                      {overview?.quotes.length ?? 0}
                    </div>
                    <div className="text-xs font-bold text-[#0d2433] mt-1">Wholesale Quotes</div>
                  </div>
                  <div className="bg-white border border-[#c3e8fb] p-5 rounded-2xl shadow-sm">
                    <div className="text-2xl font-black text-[#0a74b5] tabular-nums">
                      {overview?.farmerRequests.length ?? 0}
                    </div>
                    <div className="text-xs font-bold text-[#0d2433] mt-1">Farmer Requests</div>
                  </div>
                  <div className="bg-white border border-[#c3e8fb] p-5 rounded-2xl shadow-sm">
                    <div className="text-2xl font-black text-[#0a74b5] tabular-nums">
                      {overview?.inquiries.length ?? 0}
                    </div>
                    <div className="text-xs font-bold text-[#0d2433] mt-1">Inquiries</div>
                  </div>
                  <div className="bg-white border border-[#c3e8fb] p-5 rounded-2xl shadow-sm">
                    <div className="text-2xl font-black text-[#0a74b5] tabular-nums">
                      {overview?.newsletterCount ?? 0}
                    </div>
                    <div className="text-xs font-bold text-[#0d2433] mt-1">Subscribers</div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="bg-white border border-[#c3e8fb] rounded-2xl p-6 shadow-sm space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-[#eef8fe] text-[#0a74b5] rounded-xl flex items-center justify-center font-bold">
                        1
                      </div>
                      <h3 className="text-base font-bold text-[#0d2433]">Pages &amp; Text Editing</h3>
                    </div>
                    <p className="text-xs text-[#0d2433]/70 leading-relaxed">
                      Update homepage stats, trust promises, General Manager <strong>Veronica Gichane</strong>'s bio and portrait, and footer contacts.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('content')}
                      className="w-full rounded-xl bg-[#eef8fe] hover:bg-[#0a74b5] hover:text-white border border-[#c3e8fb] py-2 text-xs font-bold text-[#0d2433] transition-colors cursor-pointer"
                    >
                      Open Pages &amp; Text →
                    </button>
                  </div>

                  <div className="bg-white border border-[#c3e8fb] rounded-2xl p-6 shadow-sm space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-[#eef8fe] text-[#0a74b5] rounded-xl flex items-center justify-center font-bold">
                        2
                      </div>
                      <h3 className="text-base font-bold text-[#0d2433]">Page Modules &amp; Wording</h3>
                    </div>
                    <p className="text-xs text-[#0d2433]/70 leading-relaxed">
                      Edit built-in page module wording across every page or create custom split story sections and banners.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('modules')}
                      className="w-full rounded-xl bg-[#eef8fe] hover:bg-[#0a74b5] hover:text-white border border-[#c3e8fb] py-2 text-xs font-bold text-[#0d2433] transition-colors cursor-pointer"
                    >
                      Edit Page Modules &amp; Wording →
                    </button>
                  </div>

                  <div className="bg-white border border-[#c3e8fb] rounded-2xl p-6 shadow-sm space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-[#eef8fe] text-[#0a74b5] rounded-xl flex items-center justify-center font-bold">
                        3
                      </div>
                      <h3 className="text-base font-bold text-[#0d2433]">Order Dispatches</h3>
                    </div>
                    <p className="text-xs text-[#0d2433]/70 leading-relaxed">
                      Track customer milk orders, M-Pesa automated Till payments, and update fulfillment statuses.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('orders')}
                      className="w-full rounded-xl bg-[#eef8fe] hover:bg-[#0a74b5] hover:text-white border border-[#c3e8fb] py-2 text-xs font-bold text-[#0d2433] transition-colors cursor-pointer"
                    >
                      Open Order Dispatches →
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 1: PAGES & TEXT EDITOR */}
            {activeTab === 'content' && (
              <div className="bg-white border border-[#c3e8fb] rounded-2xl p-5 sm:p-7 shadow-sm space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#eef8fe] pb-4">
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: 'home', label: 'Homepage Copy & Stats' },
                        { id: 'about', label: 'About Us & General Manager' },
                        { id: 'footer', label: 'Footer & Contacts' },
                      ] as const
                    ).map((sec) => (
                      <button
                        key={sec.id}
                        type="button"
                        onClick={() => setContentSection(sec.id)}
                        className={`rounded-lg px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                          contentSection === sec.id
                            ? 'bg-[#0a74b5] text-white'
                            : 'bg-[#eef8fe] text-[#0d2433] hover:bg-[#dff1fb]'
                        }`}
                      >
                        {sec.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!confirmResetOpen ? (
                      <button
                        type="button"
                        onClick={() => setConfirmResetOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 bg-[#eef8fe] hover:bg-[#dff1fb] text-[#0d2433] border border-[#c3e8fb] text-xs font-bold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset Defaults</span>
                      </button>
                    ) : (
                      <div className="flex items-center gap-2 bg-[#fef2f2] border border-[#fecaca] rounded-xl px-3 py-1.5">
                        <span className="text-[11px] font-bold text-[#991b1b]">Reset all text?</span>
                        <button
                          type="button"
                          onClick={() => void handleResetDefaults()}
                          className="px-2.5 py-1 rounded bg-[#991b1b] text-white text-[11px] font-bold cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmResetOpen(false)}
                          className="px-2 py-1 text-[11px] font-bold text-[#0d2433] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={savingCms}
                      data-testid="cpanel-save-content-btn"
                      onClick={() => void commitSiteContent(draft)}
                      className="btn-shine inline-flex items-center gap-2 rounded-xl bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-extrabold uppercase tracking-wider px-5 py-2.5 cursor-pointer disabled:opacity-60"
                    >
                      <Save className="w-4 h-4" />
                      <span>{savingCms ? 'Saving...' : isDirty ? 'Save & Publish Changes' : 'Save Changes'}</span>
                    </button>
                  </div>
                </div>

                {contentSection === 'home' && (
                  <div className="space-y-6">
                    <div>
                      <h2 className="text-base font-bold text-[#0d2433] mb-3">
                        Fold 1 Cooperative Stats &amp; Impact Bar
                      </h2>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        <label className="block">
                          <span className="text-xs font-semibold text-[#0d2433]">Stat 1 Label</span>
                          <input
                            type="text"
                            value={draft.home.farmersLabel}
                            onChange={(e) => updateDraftHome({ farmersLabel: e.target.value })}
                            className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs font-semibold text-[#0d2433]">Farmer Owners Count</span>
                          <input
                            type="number"
                            min={100}
                            value={draft.home.farmersTarget}
                            onChange={(e) =>
                              updateDraftHome({ farmersTarget: Number(e.target.value) || 11850 })
                            }
                            className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs font-semibold text-[#0d2433]">Stat 2 Label</span>
                          <input
                            type="text"
                            value={draft.home.shelfLifeLabel}
                            onChange={(e) => updateDraftHome({ shelfLifeLabel: e.target.value })}
                            className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs font-semibold text-[#0d2433]">Stat 2 Value</span>
                          <input
                            type="text"
                            value={draft.home.shelfLifeValue}
                            onChange={(e) => updateDraftHome({ shelfLifeValue: e.target.value })}
                            className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm text-[#0d2433] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#27a8ec]"
                          />
                        </label>
                      </div>
                    </div>

                    <div>
                      <h2 className="text-base font-bold text-[#0d2433] mb-3">
                        4 Trust Promises Bar (Fold 2)
                      </h2>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {draft.home.trustItems.map((item, idx) => {
                          const isDeleted = item.deleted === true;
                          const isHidden = !isDeleted && item.visible === false;
                          return (
                            <div
                              key={idx}
                              className={`rounded-xl border p-4 space-y-2.5 ${
                                isDeleted
                                  ? 'border-rose-200 bg-rose-50/50 opacity-75'
                                  : isHidden
                                    ? 'border-amber-200 bg-amber-50/40'
                                    : 'border-[#c3e8fb] bg-[#eef8fe]/40'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="text-[11px] font-bold uppercase tracking-wider text-[#0a74b5]">
                                  Promise #{idx + 1}
                                  {isDeleted && (
                                    <span className="ml-2 text-rose-700">(Removed)</span>
                                  )}
                                  {isHidden && (
                                    <span className="ml-2 text-amber-700">(Hidden)</span>
                                  )}
                                </div>
                                <div className="flex items-center gap-1.5">
                                  {isDeleted ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const next = draft.home.trustItems.map((t, i) =>
                                          i === idx ? { ...t, visible: true, deleted: false } : t
                                        );
                                        updateDraftHome({ trustItems: next });
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#f0fdf4] text-[#15803d] text-[10px] font-bold cursor-pointer"
                                    >
                                      <RotateCcw className="w-3 h-3" />
                                      <span>Restore</span>
                                    </button>
                                  ) : (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const next = draft.home.trustItems.map((t, i) =>
                                            i === idx
                                              ? { ...t, visible: t.visible === false ? true : false }
                                              : t
                                          );
                                          updateDraftHome({ trustItems: next });
                                        }}
                                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                                          item.visible === false
                                            ? 'bg-amber-100 text-amber-800'
                                            : 'bg-[#f0fdf4] text-[#15803d]'
                                        }`}
                                      >
                                        {item.visible === false ? (
                                          <EyeOff className="w-3 h-3" />
                                        ) : (
                                          <Eye className="w-3 h-3" />
                                        )}
                                        <span>{item.visible === false ? 'Hidden' : 'Shown'}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const next = draft.home.trustItems.map((t, i) =>
                                            i === idx ? { ...t, visible: false, deleted: true } : t
                                          );
                                          updateDraftHome({ trustItems: next });
                                        }}
                                        className="p-1 rounded-lg bg-[#fef2f2] text-[#991b1b] cursor-pointer"
                                        aria-label={`Remove Promise #${idx + 1}`}
                                      >
                                        <Trash2 className="w-3 h-3" />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </div>
                              <input
                                type="text"
                                disabled={isDeleted}
                                value={item.title}
                                onChange={(e) => {
                                  const next = draft.home.trustItems.map((t, i) =>
                                    i === idx ? { ...t, title: e.target.value } : t
                                  );
                                  updateDraftHome({ trustItems: next });
                                }}
                                className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-sm font-semibold text-[#0d2433] disabled:opacity-60"
                              />
                              <textarea
                                rows={2}
                                disabled={isDeleted}
                                value={item.body}
                                onChange={(e) => {
                                  const next = draft.home.trustItems.map((t, i) =>
                                    i === idx ? { ...t, body: e.target.value } : t
                                  );
                                  updateDraftHome({ trustItems: next });
                                }}
                                className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433] disabled:opacity-60"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {(!getBuiltInModuleState(draft, 'home-shop-showcase').deleted ||
                      !getBuiltInModuleState(draft, 'home-newsletter').deleted) && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {!getBuiltInModuleState(draft, 'home-shop-showcase').deleted && (
                          <div className="space-y-3">
                            <h3 className="text-sm font-bold text-[#0d2433]">Shop Showcase Header</h3>
                            <label className="block">
                              <span className="text-xs font-semibold text-[#0d2433]">Eyebrow</span>
                              <input
                                type="text"
                                value={draft.home.shopEyebrow}
                                onChange={(e) => updateDraftHome({ shopEyebrow: e.target.value })}
                                className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
                              />
                            </label>
                            <label className="block">
                              <span className="text-xs font-semibold text-[#0d2433]">Main Heading</span>
                              <input
                                type="text"
                                value={draft.home.shopHeading}
                                onChange={(e) => updateDraftHome({ shopHeading: e.target.value })}
                                className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
                              />
                            </label>
                            <label className="block">
                              <span className="text-xs font-semibold text-[#0d2433]">Description</span>
                              <textarea
                                rows={3}
                                value={draft.home.shopDescription}
                                onChange={(e) => updateDraftHome({ shopDescription: e.target.value })}
                                className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-xs"
                              />
                            </label>
                          </div>
                        )}

                        {!getBuiltInModuleState(draft, 'home-newsletter').deleted && (
                          <div className="space-y-3">
                            <h3 className="text-sm font-bold text-[#0d2433]">Newsletter Banner</h3>
                            <label className="block">
                              <span className="text-xs font-semibold text-[#0d2433]">Heading</span>
                              <input
                                type="text"
                                value={draft.home.newsletterHeading}
                                onChange={(e) => updateDraftHome({ newsletterHeading: e.target.value })}
                                className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
                              />
                            </label>
                            <label className="block">
                              <span className="text-xs font-semibold text-[#0d2433]">Description</span>
                              <textarea
                                rows={4}
                                value={draft.home.newsletterDescription}
                                onChange={(e) =>
                                  updateDraftHome({ newsletterDescription: e.target.value })
                                }
                                className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-xs"
                              />
                            </label>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {contentSection === 'about' && (
                  <div className="space-y-6">
                    {!getBuiltInModuleState(draft, 'about-intro').deleted && (
                      <label className="block">
                        <span className="text-xs font-bold text-[#0d2433]">
                          About Page Opening Intro Statement
                        </span>
                        <textarea
                          rows={3}
                          value={draft.about.intro}
                          onChange={(e) => updateDraftAbout({ intro: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm text-[#0d2433]"
                        />
                      </label>
                    )}

                    <div className="rounded-2xl border border-[#c3e8fb] bg-[#eef8fe]/40 p-5 space-y-4">
                      <div className="text-xs font-bold uppercase tracking-wider text-[#0a74b5]">
                        General Manager&apos;s Message
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <label className="block">
                          <span className="text-xs font-semibold text-[#0d2433]">General Manager Name</span>
                          <input
                            type="text"
                            data-testid="cpanel-gm-name-input"
                            value={draft.about.managerName}
                            onChange={(e) => updateDraftAbout({ managerName: e.target.value })}
                            className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-white px-3 py-2 text-sm font-semibold"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs font-semibold text-[#0d2433]">Title / Byline</span>
                          <input
                            type="text"
                            value={draft.about.managerRole}
                            onChange={(e) => updateDraftAbout({ managerRole: e.target.value })}
                            className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-white px-3 py-2 text-sm"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs font-semibold text-[#0d2433]">Eyebrow</span>
                          <input
                            type="text"
                            value={draft.about.managerEyebrow}
                            onChange={(e) => updateDraftAbout({ managerEyebrow: e.target.value })}
                            className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-white px-3 py-2 text-sm"
                          />
                        </label>
                        <label className="block">
                          <span className="text-xs font-semibold text-[#0d2433]">Section Heading</span>
                          <input
                            type="text"
                            value={draft.about.managerHeading}
                            onChange={(e) => updateDraftAbout({ managerHeading: e.target.value })}
                            className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-white px-3 py-2 text-sm"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                        <div className="sm:col-span-3">
                          <ResilientImage
                            src={draft.about.managerImage}
                            alt={draft.about.managerName}
                            className="w-full aspect-square rounded-xl object-cover border border-[#c3e8fb]"
                          />
                        </div>
                        <div className="sm:col-span-9 space-y-2.5">
                          <label className="block">
                            <span className="text-xs font-semibold text-[#0d2433]">Portrait Image URL</span>
                            <div className="mt-1 flex gap-2">
                              <input
                                type="text"
                                value={draft.about.managerImage}
                                onChange={(e) => updateDraftAbout({ managerImage: e.target.value })}
                                className="flex-1 rounded-xl border border-[#c3e8fb] bg-white px-3 py-2 text-xs font-mono"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setPickerTarget({
                                    label: 'General Manager Portrait',
                                    onSelect: (url) => updateDraftAbout({ managerImage: url }),
                                  })
                                }
                                className="px-3 py-2 rounded-xl bg-[#0d2433] text-white text-xs font-bold cursor-pointer shrink-0"
                              >
                                Choose Image
                              </button>
                            </div>
                          </label>
                          <label className="block">
                            <span className="text-xs font-semibold text-[#0d2433]">Photo Caption</span>
                            <input
                              type="text"
                              value={draft.about.managerCaption}
                              onChange={(e) => updateDraftAbout({ managerCaption: e.target.value })}
                              className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-white px-3 py-2 text-xs"
                            />
                          </label>
                        </div>
                      </div>

                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">Highlighted Quote</span>
                        <textarea
                          rows={2}
                          value={draft.about.managerQuote}
                          onChange={(e) => updateDraftAbout({ managerQuote: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-white px-3 py-2 text-sm"
                        />
                      </label>

                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">
                          Message Body Paragraphs (separate paragraphs with a blank line)
                        </span>
                        <textarea
                          rows={5}
                          value={draft.about.managerParagraphs.join('\n\n')}
                          onChange={(e) =>
                            updateDraftAbout({
                              managerParagraphs: e.target.value
                                .split(/\n{2,}/)
                                .map((p) => p.trim())
                                .filter(Boolean),
                            })
                          }
                          className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-white px-3 py-2 text-xs leading-relaxed"
                        />
                      </label>
                    </div>

                    <div className="rounded-2xl border border-[#c3e8fb] bg-[#eef8fe]/40 p-5 space-y-4">
                      <div className="text-xs font-bold uppercase tracking-wider text-[#0a74b5]">
                        Who We Are {!getBuiltInModuleState(draft, 'about-vision-mission').deleted && '& Vision / Mission'}
                      </div>
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">Who We Are Paragraphs</span>
                        <textarea
                          rows={4}
                          value={draft.about.whoWeAreParagraphs.join('\n\n')}
                          onChange={(e) =>
                            updateDraftAbout({
                              whoWeAreParagraphs: e.target.value
                                .split(/\n{2,}/)
                                .map((p) => p.trim())
                                .filter(Boolean),
                            })
                          }
                          className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-white px-3 py-2 text-xs leading-relaxed"
                        />
                      </label>
                      {!getBuiltInModuleState(draft, 'about-vision-mission').deleted && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <label className="block">
                            <span className="text-xs font-semibold text-[#0d2433]">Vision Statement</span>
                            <textarea
                              rows={3}
                              value={draft.about.visionStatement}
                              onChange={(e) => updateDraftAbout({ visionStatement: e.target.value })}
                              className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-white px-3 py-2 text-xs"
                            />
                          </label>
                          <label className="block">
                            <span className="text-xs font-semibold text-[#0d2433]">Mission Statement</span>
                            <textarea
                              rows={3}
                              value={draft.about.missionStatement}
                              onChange={(e) => updateDraftAbout({ missionStatement: e.target.value })}
                              className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-white px-3 py-2 text-xs"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {contentSection === 'footer' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <label className="block md:col-span-2">
                      <span className="text-xs font-semibold text-[#0d2433]">Footer Summary</span>
                      <textarea
                        rows={2}
                        value={draft.footer.summary}
                        onChange={(e) => updateDraftFooter({ summary: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#0d2433]">Address Line 1</span>
                      <input
                        type="text"
                        value={draft.footer.addressLine1}
                        onChange={(e) => updateDraftFooter({ addressLine1: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#0d2433]">Address Line 2</span>
                      <input
                        type="text"
                        value={draft.footer.addressLine2}
                        onChange={(e) => updateDraftFooter({ addressLine2: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#0d2433]">Office Telephone</span>
                      <input
                        type="text"
                        value={draft.footer.phoneLabel}
                        onChange={(e) => updateDraftFooter({ phoneLabel: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#0d2433]">WhatsApp / Cell</span>
                      <input
                        type="text"
                        value={draft.footer.cellLabel}
                        onChange={(e) => updateDraftFooter({ cellLabel: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#0d2433]">Primary Email</span>
                      <input
                        type="email"
                        value={draft.footer.emailPrimary}
                        onChange={(e) => updateDraftFooter({ emailPrimary: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#0d2433]">Secondary Email</span>
                      <input
                        type="email"
                        value={draft.footer.emailSecondary}
                        onChange={(e) => updateDraftFooter({ emailSecondary: e.target.value })}
                        className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
                      />
                    </label>
                  </div>
                )}
              </div>
            )}

            {/* TAB 2: IMAGES, GALLERY & MEDIA CENTRE */}
            {activeTab === 'media' && (
              <div className="space-y-6">
                {/* Image Uploader + Media Library */}
                <div className="bg-white border border-[#c3e8fb] rounded-2xl p-5 sm:p-7 shadow-sm space-y-5">
                  <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#eef8fe] pb-5">
                    <div className="space-y-1">
                      <h2 className="text-base font-bold text-[#0d2433]">
                        Upload Photos &amp; Media Library
                      </h2>
                      <p className="text-xs text-[#0d2433]/70">
                        Upload PNG, JPG, or WebP images (up to 5 MB) to use in Gallery items, News Articles, About portraits, or Custom Page Modules.
                      </p>
                    </div>
                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                      <input
                        type="text"
                        value={uploadLabel}
                        onChange={(e) => setUploadLabel(e.target.value)}
                        placeholder="Photo label (optional)"
                        className="rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-xs text-[#0d2433]"
                      />
                      <label className="btn-shine inline-flex items-center justify-center gap-2 rounded-xl bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-extrabold uppercase tracking-wider px-4 py-2.5 cursor-pointer shrink-0">
                        <Upload className="w-4 h-4" />
                        <span>{uploadingImage ? 'Uploading...' : 'Upload Image File'}</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          disabled={uploadingImage}
                          onChange={handleFileUpload}
                          className="sr-only"
                        />
                      </label>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                    {combinedImageLibrary.map((img) => (
                      <div
                        key={img.id}
                        className="rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/40 overflow-hidden flex flex-col justify-between"
                      >
                        <div className="aspect-[4/3] bg-white overflow-hidden">
                          <ResilientImage
                            src={img.url}
                            alt={img.label}
                            loading="lazy"
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="p-2 space-y-1.5">
                          <div className="text-[11px] font-bold text-[#0d2433] truncate" title={img.label}>
                            {img.label}
                          </div>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleCopyUrl(img.url)}
                              className="flex-1 inline-flex items-center justify-center gap-1 rounded bg-white hover:bg-[#0d2433] hover:text-white border border-[#c3e8fb] py-1 text-[10px] font-bold text-[#0d2433] cursor-pointer transition-colors"
                            >
                              {copiedUrl === img.url ? (
                                <>
                                  <Check className="w-3 h-3 text-[#16a34a]" />
                                  <span>Copied</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy</span>
                                </>
                              )}
                            </button>
                            {img.isUploaded &&
                              (confirmDeleteKey === `upload:${img.id}` ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteUploadedImage(img.id, img.label)}
                                    className="px-1.5 py-1 rounded bg-[#dc2626] text-white text-[10px] font-bold cursor-pointer"
                                  >
                                    Del
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(null)}
                                    className="px-1.5 py-1 rounded bg-white border border-[#c3e8fb] text-[10px] font-bold text-[#0d2433] cursor-pointer"
                                  >
                                    No
                                  </button>
                                </>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(`upload:${img.id}`)}
                                  className="p-1 rounded bg-[#fef2f2] hover:bg-[#fee2e2] text-[#991b1b] border border-[#fecaca] cursor-pointer"
                                  aria-label={`Delete uploaded image ${img.label}`}
                                  title="Delete uploaded image"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Add / Manage Gallery Photos */}
                <div className="bg-white border border-[#c3e8fb] rounded-2xl p-5 sm:p-7 shadow-sm space-y-5">
                  <div className="flex items-center gap-2">
                    <ImageIcon className="w-5 h-5 text-[#0a74b5]" />
                    <h2 className="text-base font-bold text-[#0d2433]">
                      {editingGalleryId ? 'Edit Gallery Photo' : 'Add Photo to Gallery Page'}
                    </h2>
                  </div>

                  <form
                    onSubmit={handleSaveGalleryItem}
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end bg-[#eef8fe]/50 border border-[#c3e8fb] rounded-xl p-4"
                  >
                    <label className="block">
                      <span className="text-xs font-semibold text-[#0d2433]">Photo Title</span>
                      <input
                        type="text"
                        value={newGalleryTitle}
                        onChange={(e) => setNewGalleryTitle(e.target.value)}
                        placeholder="e.g. Kiambu Dairy Farmers AGM"
                        className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#0d2433]">Category</span>
                      <input
                        type="text"
                        value={newGalleryCategory}
                        onChange={(e) => setNewGalleryCategory(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs"
                      />
                    </label>
                    <label className="block sm:col-span-2">
                      <span className="text-xs font-semibold text-[#0d2433]">Image URL</span>
                      <div className="mt-1 flex gap-2">
                        <input
                          type="text"
                          value={newGalleryImage}
                          onChange={(e) => setNewGalleryImage(e.target.value)}
                          className="flex-1 rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPickerTarget({
                              label: 'Gallery Item Photo',
                              onSelect: (url) => setNewGalleryImage(url),
                            })
                          }
                          className="px-3 py-2 rounded-lg bg-[#0d2433] text-white text-xs font-bold cursor-pointer shrink-0"
                        >
                          Pick Photo
                        </button>
                      </div>
                    </label>
                    <label className="block sm:col-span-2 lg:col-span-3">
                      <span className="text-xs font-semibold text-[#0d2433]">Caption</span>
                      <input
                        type="text"
                        value={newGalleryCaption}
                        onChange={(e) => setNewGalleryCaption(e.target.value)}
                        placeholder="Short description shown on the Photo Gallery..."
                        className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs"
                      />
                    </label>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={savingCms}
                        className="flex-1 rounded-lg bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-bold py-2.5 px-4 cursor-pointer"
                      >
                        {editingGalleryId ? 'Update Photo' : 'Add to Gallery'}
                      </button>
                      {editingGalleryId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingGalleryId(null);
                            setNewGalleryTitle('');
                            setNewGalleryCaption('');
                          }}
                          className="rounded-lg bg-white border border-[#c3e8fb] text-xs font-bold px-3 py-2.5 cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </form>

                  <div className="divide-y divide-[#eef8fe] border border-[#eef8fe] rounded-xl">
                    {draft.galleryItems.map((item) => (
                      <div
                        key={item.id}
                        className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={resolveAssetUrl(item.image)}
                            alt={item.title}
                            className="w-14 h-11 rounded-lg object-cover border border-[#c3e8fb] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#0d2433] truncate">
                              {item.title}
                            </div>
                            <div className="text-[11px] text-[#0d2433]/65 truncate">
                              {item.category} · {item.caption}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingGalleryId(item.id);
                              setNewGalleryTitle(item.title);
                              setNewGalleryCategory(item.category);
                              setNewGalleryCaption(item.caption);
                              setNewGalleryImage(item.image);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#eef8fe] text-[#0d2433] text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = draft.galleryItems.map((g) =>
                                g.id === item.id ? { ...g, visible: !g.visible } : g
                              );
                              void commitSiteContent(
                                { ...draft, galleryItems: next },
                                'Updated gallery photo visibility.'
                              );
                            }}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 ${
                              item.visible
                                ? 'bg-[#f0fdf4] text-[#15803d]'
                                : 'bg-[#fef2f2] text-[#991b1b]'
                            }`}
                          >
                            {item.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                            <span>{item.visible ? 'Shown' : 'Hidden'}</span>
                          </button>
                          {confirmDeleteKey === `gallery:${item.id}` ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void handleDeleteGalleryItem(item)}
                                className="px-2 py-1.5 rounded-lg bg-[#dc2626] text-white text-[11px] font-bold cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(null)}
                                className="px-2 py-1.5 rounded-lg bg-white border border-[#c3e8fb] text-[#0d2433] text-[11px] font-bold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(`gallery:${item.id}`)}
                              className="p-1.5 rounded-lg bg-[#fef2f2] hover:bg-[#fee2e2] text-[#991b1b] cursor-pointer"
                              aria-label={`Delete gallery photo ${item.title}`}
                              title="Delete photo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    {draft.galleryItems.length === 0 && (
                      <p className="p-5 text-center text-xs text-[#0d2433]/65">
                        All gallery photos are currently removed. Add a new photo above or restore a built-in photo below.
                      </p>
                    )}
                  </div>

                  {(draft.deletedGalleryIds ?? []).length > 0 && (
                    <div className="border border-rose-200 rounded-xl bg-rose-50/40 p-3 space-y-2">
                      <button
                        type="button"
                        onClick={() => setShowDeletedGallery((v) => !v)}
                        className="w-full flex items-center justify-between text-xs font-bold text-rose-800 cursor-pointer"
                      >
                        <span>
                          Restore Removed Gallery Photos ({(draft.deletedGalleryIds ?? []).length})
                        </span>
                        <span>{showDeletedGallery ? 'Hide' : 'Show'}</span>
                      </button>
                      {showDeletedGallery && (
                        <div className="divide-y divide-rose-100 pt-1">
                          {(draft.deletedGalleryIds ?? []).map((gid) => {
                            const builtIn = GALLERY_ITEMS.find((g) => g.id === gid);
                            if (!builtIn) return null;
                            return (
                              <div key={gid} className="py-2 flex items-center justify-between gap-2">
                                <span className="text-xs text-[#0d2433] truncate">{builtIn.title}</span>
                                <button
                                  type="button"
                                  onClick={() => void handleRestoreGalleryItem(gid)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#c3e8fb] text-[#0a74b5] text-[11px] font-bold cursor-pointer shrink-0"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Restore</span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Add / Manage Media Centre Articles */}
                <div className="bg-white border border-[#c3e8fb] rounded-2xl p-5 sm:p-7 shadow-sm space-y-5">
                  <div className="flex items-center gap-2">
                    <Newspaper className="w-5 h-5 text-[#0a74b5]" />
                    <h2 className="text-base font-bold text-[#0d2433]">
                      {editingArticleId ? 'Edit Media Centre Article' : 'Publish News / Media Article'}
                    </h2>
                  </div>

                  <form
                    onSubmit={handleSaveMediaArticle}
                    className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 bg-[#eef8fe]/50 border border-[#c3e8fb] rounded-xl p-4"
                  >
                    <label className="block sm:col-span-2">
                      <span className="text-xs font-semibold text-[#0d2433]">Article Headline</span>
                      <input
                        type="text"
                        value={newArticleTitle}
                        onChange={(e) => setNewArticleTitle(e.target.value)}
                        placeholder="e.g. Limuru Dairy Opens New Cold-Chain Hub"
                        className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#0d2433]">Date</span>
                      <input
                        type="text"
                        value={newArticleDate}
                        onChange={(e) => setNewArticleDate(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs"
                      />
                    </label>
                    <label className="block">
                      <span className="text-xs font-semibold text-[#0d2433]">Category</span>
                      <input
                        type="text"
                        value={newArticleCategory}
                        onChange={(e) => setNewArticleCategory(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs"
                      />
                    </label>
                    <label className="block sm:col-span-2">
                      <span className="text-xs font-semibold text-[#0d2433]">Article Image</span>
                      <div className="mt-1 flex gap-2">
                        <input
                          type="text"
                          value={newArticleImage}
                          onChange={(e) => setNewArticleImage(e.target.value)}
                          className="flex-1 rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs font-mono"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPickerTarget({
                              label: 'Media Article Image',
                              onSelect: (url) => setNewArticleImage(url),
                            })
                          }
                          className="px-3 py-2 rounded-lg bg-[#0d2433] text-white text-xs font-bold cursor-pointer shrink-0"
                        >
                          Pick Photo
                        </button>
                      </div>
                    </label>
                    <label className="block sm:col-span-2 lg:col-span-3">
                      <span className="text-xs font-semibold text-[#0d2433]">Short Summary</span>
                      <input
                        type="text"
                        value={newArticleSummary}
                        onChange={(e) => setNewArticleSummary(e.target.value)}
                        placeholder="One-sentence summary for cards..."
                        className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs"
                      />
                    </label>
                    <label className="block sm:col-span-2 lg:col-span-3">
                      <span className="text-xs font-semibold text-[#0d2433]">Full Article Text</span>
                      <textarea
                        rows={3}
                        value={newArticleBody}
                        onChange={(e) => setNewArticleBody(e.target.value)}
                        placeholder="Full press release paragraphs..."
                        className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs"
                      />
                    </label>
                    <div className="sm:col-span-2 lg:col-span-3 flex gap-2 justify-end">
                      {editingArticleId && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingArticleId(null);
                            setNewArticleTitle('');
                            setNewArticleSummary('');
                            setNewArticleBody('');
                          }}
                          className="rounded-lg bg-white border border-[#c3e8fb] text-xs font-bold px-4 py-2 cursor-pointer"
                        >
                          Cancel
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={savingCms}
                        className="rounded-lg bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-bold py-2.5 px-5 cursor-pointer"
                      >
                        {editingArticleId ? 'Save Article Changes' : 'Publish Media Article'}
                      </button>
                    </div>
                  </form>

                  <div className="divide-y divide-[#eef8fe] border border-[#eef8fe] rounded-xl">
                    {draft.mediaArticles.map((art) => (
                      <div
                        key={art.id}
                        className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={resolveAssetUrl(art.image)}
                            alt={art.title}
                            className="w-14 h-11 rounded-lg object-cover border border-[#c3e8fb] shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#0d2433] truncate">{art.title}</div>
                            <div className="text-[11px] text-[#0d2433]/65 truncate">
                              {art.date} · {art.category}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingArticleId(art.id);
                              setNewArticleTitle(art.title);
                              setNewArticleCategory(art.category);
                              setNewArticleDate(art.date);
                              setNewArticleSummary(art.summary);
                              setNewArticleBody(art.body.join('\n\n'));
                              setNewArticleImage(art.image);
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#eef8fe] text-[#0d2433] text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = draft.mediaArticles.map((a) =>
                                a.id === art.id ? { ...a, visible: !a.visible } : a
                              );
                              void commitSiteContent(
                                { ...draft, mediaArticles: next },
                                'Updated article visibility.'
                              );
                            }}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 ${
                              art.visible
                                ? 'bg-[#f0fdf4] text-[#15803d]'
                                : 'bg-[#fef2f2] text-[#991b1b]'
                            }`}
                          >
                            {art.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                            <span>{art.visible ? 'Shown' : 'Hidden'}</span>
                          </button>
                          {confirmDeleteKey === `media:${art.id}` ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void handleDeleteMediaArticle(art)}
                                className="px-2 py-1.5 rounded-lg bg-[#dc2626] text-white text-[11px] font-bold cursor-pointer"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(null)}
                                className="px-2 py-1.5 rounded-lg bg-white border border-[#c3e8fb] text-[#0d2433] text-[11px] font-bold cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(`media:${art.id}`)}
                              className="p-1.5 rounded-lg bg-[#fef2f2] hover:bg-[#fee2e2] text-[#991b1b] cursor-pointer"
                              aria-label={`Delete article ${art.title}`}
                              title="Delete article"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    {draft.mediaArticles.length === 0 && (
                      <p className="p-5 text-center text-xs text-[#0d2433]/65">
                        All media articles are currently removed. Publish a new article above or restore one below.
                      </p>
                    )}
                  </div>

                  {(draft.deletedMediaIds ?? []).length > 0 && (
                    <div className="border border-rose-200 rounded-xl bg-rose-50/40 p-3 space-y-2">
                      <button
                        type="button"
                        onClick={() => setShowDeletedMedia((v) => !v)}
                        className="w-full flex items-center justify-between text-xs font-bold text-rose-800 cursor-pointer"
                      >
                        <span>
                          Restore Removed Articles ({(draft.deletedMediaIds ?? []).length})
                        </span>
                        <span>{showDeletedMedia ? 'Hide' : 'Show'}</span>
                      </button>
                      {showDeletedMedia && (
                        <div className="divide-y divide-rose-100 pt-1">
                          {(draft.deletedMediaIds ?? []).map((mid) => {
                            const builtIn = MEDIA_ARTICLES.find((m) => m.id === mid);
                            if (!builtIn) return null;
                            return (
                              <div key={mid} className="py-2 flex items-center justify-between gap-2">
                                <span className="text-xs text-[#0d2433] truncate">{builtIn.title}</span>
                                <button
                                  type="button"
                                  onClick={() => void handleRestoreMediaArticle(mid)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#c3e8fb] text-[#0a74b5] text-[11px] font-bold cursor-pointer shrink-0"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>Restore</span>
                                </button>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB: SHOP PRODUCTS CATALOG */}
            {activeTab === 'products' && (() => {
              const allProducts = getResolvedProducts(draft);
              const pq = productSearch.trim().toLowerCase();
              const filteredAdminProducts = pq
                ? allProducts.filter((p) =>
                    `${p.name} ${p.brand} ${p.flavourLabel} ${p.size}`.toLowerCase().includes(pq)
                  )
                : allProducts;
              const deletedProductIds = draft.deletedProductIds ?? [];
              return (
                <div className="space-y-6">
                  <div className="bg-white border border-[#c3e8fb] rounded-2xl p-5 sm:p-7 shadow-sm space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Package className="w-5 h-5 text-[#0a74b5]" />
                        <div>
                          <h2 className="text-base font-bold text-[#0d2433]">
                            {editingProductId ? 'Edit Shop Product' : 'Add or Manage Shop Products'}
                          </h2>
                          <p className="text-xs text-[#0d2433]/65">
                            Every change updates the Homepage showcase, Shop, Cart pricing, Search, and server checkout immediately.
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold text-[#0a74b5] bg-[#eef8fe] px-3 py-1.5 rounded-lg border border-[#c3e8fb] self-start">
                        {allProducts.length} active SKUs
                      </span>
                    </div>

                    <form
                      onSubmit={handleSaveProduct}
                      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-[#eef8fe]/50 border border-[#c3e8fb] rounded-xl p-4"
                    >
                      <label className="block sm:col-span-2">
                        <span className="text-xs font-semibold text-[#0d2433]">Product Name</span>
                        <input
                          type="text"
                          value={prodName}
                          onChange={(e) => setProdName(e.target.value)}
                          placeholder="e.g. Relish Mango Yoghurt"
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">Brand</span>
                        <select
                          value={prodBrand}
                          onChange={(e) => setProdBrand(e.target.value as Product['brand'])}
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs"
                        >
                          <option value="Relish">Relish</option>
                          <option value="Limuru Fresh">Limuru Fresh</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">Price (KES)</span>
                        <input
                          type="number"
                          min={1}
                          max={100000}
                          value={prodPriceKes}
                          onChange={(e) => setProdPriceKes(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs tabular-nums"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">Flavour Group</span>
                        <select
                          value={prodFlavour}
                          onChange={(e) => {
                            const val = e.target.value as Exclude<FlavourKey, 'all'>;
                            setProdFlavour(val);
                            const opt = PRODUCT_FLAVOUR_OPTIONS.find((f) => f.value === val);
                            if (opt) setProdFlavourLabel(opt.label);
                          }}
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs"
                        >
                          {PRODUCT_FLAVOUR_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">Display Label</span>
                        <input
                          type="text"
                          value={prodFlavourLabel}
                          onChange={(e) => setProdFlavourLabel(e.target.value)}
                          placeholder="e.g. Strawberry"
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">Pack Size</span>
                        <select
                          value={prodSize}
                          onChange={(e) => {
                            const nextSize = e.target.value as SizeLabel;
                            setProdSize(nextSize);
                            const match = PRODUCT_SIZE_OPTIONS.find((s) => s.value === nextSize);
                            if (match) setProdLitres(String(match.litres));
                          }}
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs"
                        >
                          {PRODUCT_SIZE_OPTIONS.map((s) => (
                            <option key={s.value} value={s.value}>
                              {s.value}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">Homepage Order (opt.)</span>
                        <input
                          type="number"
                          min={1}
                          max={99}
                          value={prodShowcaseOrder}
                          onChange={(e) => setProdShowcaseOrder(e.target.value)}
                          placeholder="1–5 to feature"
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs tabular-nums"
                        />
                      </label>
                      <label className="block sm:col-span-2 lg:col-span-4">
                        <span className="text-xs font-semibold text-[#0d2433]">Product Image URL</span>
                        <div className="mt-1 flex gap-2">
                          <input
                            type="text"
                            value={prodImage}
                            onChange={(e) => setProdImage(e.target.value)}
                            className="flex-1 min-w-0 rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs font-mono"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setPickerTarget({
                                label: 'Product Photo',
                                onSelect: (url) => setProdImage(url),
                              })
                            }
                            className="px-3 py-2 rounded-lg bg-[#0d2433] text-white text-xs font-bold cursor-pointer shrink-0"
                          >
                            Pick Photo
                          </button>
                        </div>
                      </label>
                      <label className="block sm:col-span-2 lg:col-span-3">
                        <span className="text-xs font-semibold text-[#0d2433]">Short Description</span>
                        <input
                          type="text"
                          value={prodDescription}
                          onChange={(e) => setProdDescription(e.target.value)}
                          placeholder="Smooth cultured dairy made from fresh Limuru highland milk."
                          className="mt-1 w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs"
                        />
                      </label>
                      <div className="flex items-end gap-2">
                        <button
                          type="submit"
                          disabled={savingCms}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-bold py-2.5 px-4 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>{editingProductId ? 'Update SKU' : 'Add Product'}</span>
                        </button>
                        {editingProductId && (
                          <button
                            type="button"
                            onClick={resetProductForm}
                            className="rounded-lg bg-white border border-[#c3e8fb] text-xs font-bold px-3 py-2.5 cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </form>

                    <div className="flex items-center gap-3">
                      <input
                        type="search"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        placeholder="Search products by name, brand, flavour, or size..."
                        className="w-full sm:max-w-sm rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/40 px-3 py-2 text-xs"
                      />
                    </div>

                    <div className="divide-y divide-[#eef8fe] border border-[#eef8fe] rounded-xl">
                      {filteredAdminProducts.map((prod) => {
                        const isVisible = prod.visible !== false;
                        return (
                          <div
                            key={prod.id}
                            className={`p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                              !isVisible ? 'bg-amber-50/40' : ''
                            }`}
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={resolveAssetUrl(prod.image)}
                                alt={prod.name}
                                className="w-12 h-12 rounded-lg object-contain bg-[#eef8fe]/50 border border-[#c3e8fb] p-1 shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-[#0d2433] flex flex-wrap items-center gap-1.5">
                                  <span className="truncate">{prod.name}</span>
                                  <span className="px-1.5 py-0.5 rounded bg-[#eef8fe] text-[#0a74b5] text-[10px] font-bold">
                                    {prod.size}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-[#0d2433] text-white text-[10px] font-bold tabular-nums">
                                    KES {prod.priceKes}
                                  </span>
                                  {prod.showcaseOrder !== undefined && (
                                    <span className="px-1.5 py-0.5 rounded bg-sky-100 text-sky-800 text-[10px] font-bold">
                                      Home #{prod.showcaseOrder}
                                    </span>
                                  )}
                                  {prod.isCustom && (
                                    <span className="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                      Custom
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-[#0d2433]/65 truncate">
                                  {prod.brand} · {prod.flavourLabel} · {prod.description}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                              <button
                                type="button"
                                data-testid={`toggle-stock-${prod.id}`}
                                onClick={() => {
                                  const currentlyInStock = prod.inStock !== false;
                                  const next = allProducts.map((p) =>
                                    p.id === prod.id ? { ...p, inStock: !currentlyInStock } : p
                                  );
                                  void commitSiteContent(
                                    { ...draft, products: next },
                                    `"${prod.name} (${prod.size})" marked ${!currentlyInStock ? 'In Stock' : 'Out of Stock'}.`
                                  );
                                }}
                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 ${
                                  prod.inStock === false
                                    ? 'bg-[#fef2f2] border border-[#fecaca] text-[#b91c1c]'
                                    : 'bg-[#eef8fe] border border-[#c3e8fb] text-[#0a74b5]'
                                }`}
                              >
                                <span>{prod.inStock === false ? 'Out of Stock' : 'In Stock'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingProductId(prod.id);
                                  setProdName(prod.name);
                                  setProdBrand(prod.brand);
                                  setProdFlavour(prod.flavour);
                                  setProdFlavourLabel(prod.flavourLabel);
                                  setProdSize(prod.size);
                                  setProdLitres(String(prod.litres));
                                  setProdPriceKes(String(prod.priceKes));
                                  setProdShowcaseOrder(
                                    prod.showcaseOrder !== undefined ? String(prod.showcaseOrder) : ''
                                  );
                                  setProdImage(prod.image);
                                  setProdDescription(prod.description);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-[#eef8fe] text-[#0d2433] text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = allProducts.map((p) =>
                                    p.id === prod.id ? { ...p, visible: !isVisible } : p
                                  );
                                  void commitSiteContent(
                                    { ...draft, products: next },
                                    `Product "${prod.name} (${prod.size})" is now ${!isVisible ? 'visible' : 'hidden'}.`
                                  );
                                }}
                                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 ${
                                  isVisible
                                    ? 'bg-[#f0fdf4] text-[#15803d]'
                                    : 'bg-[#fef2f2] text-[#991b1b]'
                                }`}
                              >
                                {isVisible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                                <span>{isVisible ? 'Shown' : 'Hidden'}</span>
                              </button>
                              {confirmDeleteKey === `product:${prod.id}` ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteProduct(prod)}
                                    className="px-2 py-1.5 rounded-lg bg-[#dc2626] text-white text-[11px] font-bold cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(null)}
                                    className="px-2 py-1.5 rounded-lg bg-white border border-[#c3e8fb] text-[#0d2433] text-[11px] font-bold cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(`product:${prod.id}`)}
                                  className="p-1.5 rounded-lg bg-[#fef2f2] hover:bg-[#fee2e2] text-[#991b1b] cursor-pointer"
                                  aria-label={`Delete product ${prod.name} ${prod.size}`}
                                  title="Delete product"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                      {filteredAdminProducts.length === 0 && (
                        <p className="p-5 text-center text-xs text-[#0d2433]/65">
                          No matching products found.
                        </p>
                      )}
                    </div>

                    {deletedProductIds.length > 0 && (
                      <div className="border border-rose-200 rounded-xl bg-rose-50/40 p-3 space-y-2">
                        <button
                          type="button"
                          onClick={() => setShowDeletedProducts((v) => !v)}
                          className="w-full flex items-center justify-between text-xs font-bold text-rose-800 cursor-pointer"
                        >
                          <span>
                            Restore Removed Built-In Products ({deletedProductIds.length})
                          </span>
                          <span>{showDeletedProducts ? 'Hide' : 'Show'}</span>
                        </button>
                        {showDeletedProducts && (
                          <div className="divide-y divide-rose-100 pt-1">
                            {deletedProductIds.map((pid) => {
                              const builtIn = PRODUCTS.find((p) => p.id === pid);
                              if (!builtIn) return null;
                              return (
                                <div key={pid} className="py-2 flex items-center justify-between gap-2">
                                  <span className="text-xs text-[#0d2433] truncate">
                                    {builtIn.name} ({builtIn.size}) · KES {builtIn.priceKes}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => void handleRestoreProduct(pid)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#c3e8fb] text-[#0a74b5] text-[11px] font-bold cursor-pointer shrink-0"
                                  >
                                    <RotateCcw className="w-3 h-3" />
                                    <span>Restore</span>
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* TAB: WHOLESALE PACKS & BUNDLES */}
            {activeTab === 'wholesale' && (
              <CpanelWholesalePanel
                draft={draft}
                savingCms={savingCms}
                onCommitSiteContent={commitSiteContent}
                onOpenImagePicker={(label, onSelect) => setPickerTarget({ label, onSelect })}
                onError={(msg) => setError(msg)}
              />
            )}

            {/* TAB 3: PAGE MODULES & WORDING EDITOR */}
            {activeTab === 'modules' && (
              <CpanelModulesPanel
                draft={draft}
                isDirty={isDirty}
                savingCms={savingCms}
                onUpdateDraft={setDraft}
                onMarkDirty={() => setIsDirty(true)}
                onCommitSiteContent={commitSiteContent}
                onError={(msg) => setError(msg)}
                onNavigate={onNavigate}
                onOpenImagePicker={(label, onSelect) =>
                  setPickerTarget({ label, onSelect })
                }
              />
            )}

            {/* TAB 4: ORDER DISPATCHES & REQUESTS */}
            {activeTab === 'orders' && (
              <div className="space-y-6">
                {overview && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    <div className="bg-white border border-[#c3e8fb] p-5 rounded-2xl shadow-sm">
                      <div className="text-2xl font-black text-[#0a74b5] tabular-nums">
                        {mergedOrders.length}
                      </div>
                      <div className="text-xs font-bold text-[#0d2433] mt-1">Orders Logged</div>
                    </div>
                    <div className="bg-white border border-[#c3e8fb] p-5 rounded-2xl shadow-sm">
                      <div className="text-2xl font-black text-[#0a74b5] tabular-nums">
                        {overview.quotes.length}
                      </div>
                      <div className="text-xs font-bold text-[#0d2433] mt-1">Wholesale Quotes</div>
                    </div>
                    <div className="bg-white border border-[#c3e8fb] p-5 rounded-2xl shadow-sm">
                      <div className="text-2xl font-black text-[#0a74b5] tabular-nums">
                        {overview.farmerRequests.length}
                      </div>
                      <div className="text-xs font-bold text-[#0d2433] mt-1">Farmer Requests</div>
                    </div>
                    <div className="bg-white border border-[#c3e8fb] p-5 rounded-2xl shadow-sm">
                      <div className="text-2xl font-black text-[#0a74b5] tabular-nums">
                        {overview.newsletterCount}
                      </div>
                      <div className="text-xs font-bold text-[#0d2433] mt-1">Subscribers</div>
                    </div>
                  </div>
                )}

                <div className="bg-white border border-[#c3e8fb] rounded-2xl shadow-sm overflow-hidden space-y-4 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Truck className="w-5 h-5 text-[#0a74b5]" />
                      <h2 className="text-base font-bold text-[#0d2433]">Live Order Dispatches</h2>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#0d2433]/60 font-semibold">
                        {mergedOrders.length} orders
                      </span>
                      <button
                        type="button"
                        disabled={mergedOrders.length === 0}
                        onClick={() =>
                          downloadCsvFile(
                            `limuru-orders-${new Date().toISOString().slice(0, 10)}.csv`,
                            ['Order #', 'Placed At', 'Customer', 'Phone', 'Email', 'Zone', 'Address', 'Window', 'Items', 'Subtotal (KES)', 'Delivery Fee (KES)', 'Total (KES)', 'Payment Method', 'Payment Status', 'M-Pesa Receipt', 'Status'],
                            mergedOrders.map((o) => [
                              o.orderNumber,
                              o.placedAt,
                              o.customerName,
                              o.phone,
                              o.customerEmail ?? '',
                              o.deliveryZoneLabel ?? '',
                              o.address,
                              o.deliveryWindowLabel ?? '',
                              o.items.map((i) => `${i.name} (${i.size}) x${i.quantity}`).join('; '),
                              o.subtotalKes,
                              o.deliveryFeeKes,
                              o.totalKes,
                              o.paymentMethod,
                              o.paymentStatus ?? 'pending',
                              o.mpesaReceiptNumber ?? '',
                              o.status ?? 'confirmed',
                            ])
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#eef8fe] hover:bg-[#0a74b5] hover:text-white border border-[#c3e8fb] px-3 py-1.5 text-[11px] font-bold text-[#0d2433] cursor-pointer disabled:opacity-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download CSV</span>
                      </button>
                    </div>
                  </div>

                  {mergedOrders.length === 0 ? (
                    <p className="text-xs text-[#0d2433]/65 py-6 text-center">No orders placed yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#eef8fe] text-[#0d2433] font-bold border-b border-[#c3e8fb]">
                          <tr>
                            <th className="p-3">Order #</th>
                            <th className="p-3">Customer</th>
                            <th className="p-3">Phone</th>
                            <th className="p-3">Total (KES)</th>
                            <th className="p-3">Payment</th>
                            <th className="p-3">Status</th>
                            <th className="p-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#eef8fe]">
                          {mergedOrders.map((ord) => (
                            <tr key={ord.orderNumber} className="hover:bg-[#f7fbff]">
                              <td className="p-3 font-mono font-bold text-[#0a74b5]">
                                #{ord.orderNumber}
                              </td>
                              <td className="p-3 font-semibold text-[#0d2433]">{ord.customerName}</td>
                              <td className="p-3 text-[#0d2433]/80">{ord.phone}</td>
                              <td className="p-3 font-bold tabular-nums">KES {ord.totalKes}</td>
                              <td className="p-3">
                                <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-[#eef8fe] text-[#0a74b5]">
                                  {ord.paymentMethod} ({ord.paymentStatus || 'pending'})
                                </span>
                              </td>
                              <td className="p-3">
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                    ord.status === 'delivered'
                                      ? 'bg-[#16a34a]/15 text-[#15803d]'
                                      : 'bg-[#0a74b5]/15 text-[#0a74b5]'
                                  }`}
                                >
                                  {ord.status || 'confirmed'}
                                </span>
                              </td>
                              <td className="p-3 text-right space-x-1 whitespace-nowrap">
                                {(['confirmed', 'packing', 'dispatched', 'delivered'] as const).map(
                                  (st) => (
                                    <button
                                      key={st}
                                      type="button"
                                      onClick={() => void handleOrderStatusUpdate(ord.orderNumber, st)}
                                      className="px-2 py-1 rounded bg-[#eef8fe] hover:bg-[#0a74b5] hover:text-white text-[#0d2433] font-bold text-[10px] uppercase cursor-pointer transition-colors"
                                    >
                                      {st}
                                    </button>
                                  )
                                )}
                                {confirmDeleteKey === `order:${ord.orderNumber}` ? (
                                  <span className="inline-flex items-center gap-1 ml-1">
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteOrder(ord.orderNumber)}
                                      className="px-2 py-1 rounded bg-[#dc2626] text-white font-bold text-[10px] uppercase cursor-pointer"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteKey(null)}
                                      className="px-2 py-1 rounded bg-white border border-[#c3e8fb] text-[#0d2433] font-bold text-[10px] uppercase cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(`order:${ord.orderNumber}`)}
                                    className="p-1 rounded bg-[#fef2f2] hover:bg-[#fee2e2] text-[#991b1b] cursor-pointer align-middle ml-1"
                                    aria-label={`Delete order ${ord.orderNumber}`}
                                    title="Delete order"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div className="bg-white border border-[#c3e8fb] rounded-2xl shadow-sm overflow-hidden space-y-4 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Package className="w-5 h-5 text-[#0a74b5]" />
                      <h2 className="text-base font-bold text-[#0d2433]">Wholesale Quote Requests</h2>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#0d2433]/60 font-semibold">
                        {overview?.quotes.length ?? 0} quotes
                      </span>
                      <button
                        type="button"
                        disabled={!overview?.quotes || overview.quotes.length === 0}
                        onClick={() =>
                          downloadCsvFile(
                            `limuru-wholesale-quotes-${new Date().toISOString().slice(0, 10)}.csv`,
                            ['Quote #', 'Created At', 'Organization', 'Contact', 'Phone', 'Zone', 'Items', 'Retail Equiv (KES)', 'Total (KES)', 'Savings (KES)', 'Notes'],
                            (overview?.quotes ?? []).map((q) => [
                              q.quoteNumber,
                              q.createdAt,
                              q.organizationName,
                              q.contactName,
                              q.phone,
                              q.deliveryZoneLabel,
                              q.items.map((i) => `${i.packName} (${i.packLabel}) x${i.crates}`).join('; '),
                              q.retailEquivalentKes,
                              q.estimatedTotalKes,
                              q.totalSavingsKes,
                              q.notes,
                            ])
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#eef8fe] hover:bg-[#0a74b5] hover:text-white border border-[#c3e8fb] px-3 py-1.5 text-[11px] font-bold text-[#0d2433] cursor-pointer disabled:opacity-50"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Download CSV</span>
                      </button>
                    </div>
                  </div>

                  {!overview?.quotes || overview.quotes.length === 0 ? (
                    <p className="text-xs text-[#0d2433]/65 py-6 text-center">No wholesale quotes submitted yet.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-[#eef8fe] text-[#0d2433] font-bold border-b border-[#c3e8fb]">
                          <tr>
                            <th className="p-3">Quote #</th>
                            <th className="p-3">Organization</th>
                            <th className="p-3">Contact</th>
                            <th className="p-3">Phone</th>
                            <th className="p-3">Zone</th>
                            <th className="p-3">Total (KES)</th>
                            <th className="p-3 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#eef8fe]">
                          {overview.quotes.map((q) => (
                            <tr key={q.quoteNumber} className="hover:bg-[#f7fbff]">
                              <td className="p-3 font-mono font-bold text-[#0a74b5]">#{q.quoteNumber}</td>
                              <td className="p-3 font-semibold text-[#0d2433]">{q.organizationName}</td>
                              <td className="p-3 text-[#0d2433]/80">{q.contactName}</td>
                              <td className="p-3 text-[#0d2433]/80">{q.phone}</td>
                              <td className="p-3 text-[#0d2433]/80">{q.deliveryZoneLabel}</td>
                              <td className="p-3 font-bold tabular-nums">KES {q.estimatedTotalKes}</td>
                              <td className="p-3 text-right whitespace-nowrap">
                                {confirmDeleteKey === `quote:${q.quoteNumber}` ? (
                                  <span className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => void handleDeleteQuote(q.quoteNumber)}
                                      className="px-2 py-1 rounded bg-[#dc2626] text-white font-bold text-[10px] uppercase cursor-pointer"
                                    >
                                      Confirm
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteKey(null)}
                                      className="px-2 py-1 rounded bg-white border border-[#c3e8fb] text-[#0d2433] font-bold text-[10px] uppercase cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(`quote:${q.quoteNumber}`)}
                                    className="p-1 rounded bg-[#fef2f2] hover:bg-[#fee2e2] text-[#991b1b] cursor-pointer"
                                    aria-label={`Delete quote ${q.quoteNumber}`}
                                    title="Delete quote"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB: FARMER REQUESTS */}
            {activeTab === 'farmers' && (
              <div className="bg-white border border-[#c3e8fb] rounded-2xl shadow-sm overflow-hidden space-y-4 p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-[#0a74b5]" />
                    <h2 className="text-base font-bold text-[#0d2433]">Farmer Service Requests</h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#0d2433]/60 font-semibold">
                      {overview?.farmerRequests.length ?? 0} requests
                    </span>
                    <button
                      type="button"
                      disabled={!overview?.farmerRequests || overview.farmerRequests.length === 0}
                      onClick={() =>
                        downloadCsvFile(
                          `limuru-farmer-requests-${new Date().toISOString().slice(0, 10)}.csv`,
                          ['Request ID', 'Created At', 'Member #', 'Farmer Name', 'Phone', 'Route Area', 'Service Type', 'Herd / Qty', 'Notes', 'Status'],
                          (overview?.farmerRequests ?? []).map((r) => [
                            r.requestId,
                            r.createdAt,
                            r.memberNumber ?? '',
                            r.farmerName,
                            r.phone,
                            r.routeArea,
                            r.serviceType,
                            r.quantityOrHerdSize ?? '',
                            r.notes ?? '',
                            r.status,
                          ])
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#eef8fe] hover:bg-[#0a74b5] hover:text-white border border-[#c3e8fb] px-3 py-1.5 text-[11px] font-bold text-[#0d2433] cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download CSV</span>
                    </button>
                  </div>
                </div>

                {(!overview?.farmerRequests || overview.farmerRequests.length === 0) ? (
                  <p className="text-xs text-[#0d2433]/65 py-6 text-center">No farmer service requests submitted yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#eef8fe] text-[#0d2433] font-bold border-b border-[#c3e8fb]">
                        <tr>
                          <th className="p-3">ID #</th>
                          <th className="p-3">Farmer Name</th>
                          <th className="p-3">Phone</th>
                          <th className="p-3">Route Area</th>
                          <th className="p-3">Service</th>
                          <th className="p-3">Status</th>
                          <th className="p-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#eef8fe]">
                        {overview.farmerRequests.map((req) => (
                          <tr key={req.requestId} className="hover:bg-[#f7fbff]">
                            <td className="p-3 font-mono font-bold text-[#0a74b5]">#{req.requestId}</td>
                            <td className="p-3 font-semibold text-[#0d2433]">{req.farmerName}</td>
                            <td className="p-3 text-[#0d2433]/80">{req.phone}</td>
                            <td className="p-3 text-[#0d2433]/80">{req.routeArea}</td>
                            <td className="p-3 font-semibold uppercase text-[#0a74b5]">{req.serviceType}</td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-[#eef8fe] text-[#0a74b5]">
                                {req.status}
                              </span>
                            </td>
                            <td className="p-3 text-right space-x-1 whitespace-nowrap">
                              {(['submitted', 'assigned', 'completed'] as const).map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  onClick={() => void handleFarmerRequestStatusUpdate(req.requestId, st)}
                                  className="px-2 py-1 rounded bg-[#eef8fe] hover:bg-[#0a74b5] hover:text-white text-[#0d2433] font-bold text-[10px] uppercase cursor-pointer transition-colors"
                                >
                                  {st}
                                </button>
                              ))}
                              {confirmDeleteKey === `farmer:${req.requestId}` ? (
                                <span className="inline-flex items-center gap-1 ml-1">
                                  <button
                                    type="button"
                                    onClick={() => void handleDeleteFarmerRequest(req.requestId)}
                                    className="px-2 py-1 rounded bg-[#dc2626] text-white font-bold text-[10px] uppercase cursor-pointer"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteKey(null)}
                                    className="px-2 py-1 rounded bg-white border border-[#c3e8fb] text-[#0d2433] font-bold text-[10px] uppercase cursor-pointer"
                                  >
                                    Cancel
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(`farmer:${req.requestId}`)}
                                  className="p-1 rounded bg-[#fef2f2] hover:bg-[#fee2e2] text-[#991b1b] cursor-pointer align-middle ml-1"
                                  aria-label={`Delete farmer request ${req.requestId}`}
                                  title="Delete farmer request"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB: CONTACT INQUIRIES */}
            {activeTab === 'inquiries' && (
              <div className="bg-white border border-[#c3e8fb] rounded-2xl shadow-sm overflow-hidden space-y-4 p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <HelpCircle className="w-5 h-5 text-[#0a74b5]" />
                    <h2 className="text-base font-bold text-[#0d2433]">Customer &amp; Farmer Inquiries</h2>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-[#0d2433]/60 font-semibold">
                      {overview?.inquiries.length ?? 0} inquiries
                    </span>
                    <button
                      type="button"
                      disabled={!overview?.inquiries || overview.inquiries.length === 0}
                      onClick={() =>
                        downloadCsvFile(
                          `limuru-inquiries-${new Date().toISOString().slice(0, 10)}.csv`,
                          ['Inquiry ID', 'Created At', 'Name', 'Email', 'Phone', 'Topic', 'Status', 'Message'],
                          (overview?.inquiries ?? []).map((i) => [
                            i.inquiryId,
                            i.createdAt,
                            i.name,
                            i.email,
                            i.phone ?? '',
                            i.topic,
                            i.status,
                            i.message,
                          ])
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#eef8fe] hover:bg-[#0a74b5] hover:text-white border border-[#c3e8fb] px-3 py-1.5 text-[11px] font-bold text-[#0d2433] cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download CSV</span>
                    </button>
                  </div>
                </div>

                {(!overview?.inquiries || overview.inquiries.length === 0) ? (
                  <p className="text-xs text-[#0d2433]/65 py-6 text-center">No contact inquiries received yet.</p>
                ) : (
                  <div className="divide-y divide-[#eef8fe]">
                    {overview.inquiries.map((inq) => (
                      <div key={inq.inquiryId} className="py-4 space-y-2">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#0a74b5]">#{inq.inquiryId}</span>
                            <span className="text-xs font-bold text-[#0d2433]">{inq.name}</span>
                            <span className="text-xs text-[#0d2433]/60">({inq.email})</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-[#eef8fe] text-[#0a74b5]">
                              {inq.topic}
                            </span>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${inq.status === 'responded' ? 'bg-[#16a34a]/15 text-[#15803d]' : 'bg-[#f59e0b]/15 text-[#b45309]'}`}>
                              {inq.status}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleInquiryStatusUpdate(inq.inquiryId, inq.status === 'responded' ? 'open' : 'responded')}
                              className="px-2.5 py-1 rounded bg-[#0d2433] text-white font-bold text-[10px] uppercase cursor-pointer"
                            >
                              {inq.status === 'responded' ? 'Mark Open' : 'Mark Responded'}
                            </button>
                            {confirmDeleteKey === `inquiry:${inq.inquiryId}` ? (
                              <span className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteInquiry(inq.inquiryId)}
                                  className="px-2 py-1 rounded bg-[#dc2626] text-white font-bold text-[10px] uppercase cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(null)}
                                  className="px-2 py-1 rounded bg-white border border-[#c3e8fb] text-[#0d2433] font-bold text-[10px] uppercase cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(`inquiry:${inq.inquiryId}`)}
                                className="p-1 rounded bg-[#fef2f2] hover:bg-[#fee2e2] text-[#991b1b] cursor-pointer"
                                aria-label={`Delete inquiry ${inq.inquiryId}`}
                                title="Delete inquiry"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                        <p className="text-xs text-[#0d2433]/80 bg-[#eef8fe]/40 p-3 rounded-xl border border-[#c3e8fb]">
                          {inq.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB: ENCRYPTED INTEGRATIONS VAULT */}
            {activeTab === 'integrations' && (
              <CpanelIntegrationsPanel
                buildHeaders={buildAdminFetchHeaders}
                onSuccess={(msg) => {
                  setError('');
                  setSuccessMsg(msg);
                }}
                onError={(msg) => setError(msg)}
              />
            )}

            {/* TAB: ADMIN AUDIT LOG */}
            {activeTab === 'audit' && (
              <CpanelAuditLogPanel
                buildHeaders={buildAdminFetchHeaders}
                onError={(msg) => setError(msg)}
              />
            )}

            {/* TAB 5: CLOUD BACKUP */}
            {activeTab === 'backup' && (
              <div className="space-y-6">
                <div className="bg-white border border-[#27a8ec] p-6 sm:p-8 rounded-2xl shadow-sm space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-[#eef8fe] text-[#0a74b5] flex items-center justify-center rounded-xl border border-[#c3e8fb]">
                        <CloudUpload className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-base font-bold text-[#0d2433]">
                          Google Drive Cloud Backup &amp; Quick CSV Exports
                        </h2>
                        <p className="text-xs text-[#0d2433]/70">
                          Back up all orders, wholesale quotes, farmer requests, and Site cPanel content to Google Drive or download spreadsheet CSVs.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={driveUploading}
                        onClick={() => void handleCreateSecretsConfigInDrive()}
                        className="btn-shine rounded-xl inline-flex items-center gap-2 bg-[#0d2433] hover:bg-[#0a74b5] text-white text-xs font-bold uppercase tracking-wider px-4 py-3 cursor-pointer disabled:opacity-60"
                      >
                        <KeyRound className="w-4 h-4 text-[#8fd5f7]" />
                        <span>Export Server Env Checklist to Drive</span>
                      </button>

                      <button
                        type="button"
                        disabled={driveUploading || !overview}
                        onClick={() => void handleGoogleDriveBackup()}
                        className="btn-shine rounded-xl inline-flex items-center gap-2 bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-bold uppercase tracking-wider px-5 py-3 cursor-pointer disabled:opacity-60"
                      >
                        <CloudUpload className={`w-4 h-4 ${driveUploading ? 'animate-bounce' : ''}`} />
                        <span>
                          {driveUploading ? 'Uploading to Drive...' : 'Backup to Google Drive'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {driveMessage && (
                    <div className="bg-[#eef8fe] border border-[#8fd5f7] rounded-xl p-3.5 text-xs font-semibold text-[#0d2433] flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#0a74b5] shrink-0" />
                      <span>{driveMessage}</span>
                    </div>
                  )}

                  <div className="pt-4 border-t border-[#eef8fe] flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={mergedOrders.length === 0}
                      onClick={() =>
                        downloadCsvFile(
                          `limuru-orders-${new Date().toISOString().slice(0, 10)}.csv`,
                          ['Order #', 'Placed At', 'Customer', 'Phone', 'Email', 'Zone', 'Total (KES)', 'Payment', 'Status'],
                          mergedOrders.map((o) => [
                            o.orderNumber, o.placedAt, o.customerName, o.phone, o.customerEmail ?? '', o.deliveryZoneLabel ?? '', o.totalKes, o.paymentMethod, o.status ?? 'confirmed',
                          ])
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#eef8fe] border border-[#c3e8fb] px-3.5 py-2 text-xs font-bold text-[#0d2433] cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5 text-[#0a74b5]" />
                      <span>Orders CSV ({mergedOrders.length})</span>
                    </button>
                    <button
                      type="button"
                      disabled={!overview?.quotes?.length}
                      onClick={() =>
                        downloadCsvFile(
                          `limuru-wholesale-quotes-${new Date().toISOString().slice(0, 10)}.csv`,
                          ['Quote #', 'Created At', 'Organization', 'Contact', 'Phone', 'Zone', 'Total (KES)', 'Savings (KES)'],
                          (overview?.quotes ?? []).map((q) => [
                            q.quoteNumber, q.createdAt, q.organizationName, q.contactName, q.phone, q.deliveryZoneLabel, q.estimatedTotalKes, q.totalSavingsKes,
                          ])
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#eef8fe] border border-[#c3e8fb] px-3.5 py-2 text-xs font-bold text-[#0d2433] cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5 text-[#0a74b5]" />
                      <span>Quotes CSV ({overview?.quotes.length ?? 0})</span>
                    </button>
                    <button
                      type="button"
                      disabled={!overview?.farmerRequests?.length}
                      onClick={() =>
                        downloadCsvFile(
                          `limuru-farmer-requests-${new Date().toISOString().slice(0, 10)}.csv`,
                          ['Request ID', 'Created At', 'Farmer', 'Phone', 'Route Area', 'Service', 'Status'],
                          (overview?.farmerRequests ?? []).map((r) => [
                            r.requestId, r.createdAt, r.farmerName, r.phone, r.routeArea, r.serviceType, r.status,
                          ])
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#eef8fe] border border-[#c3e8fb] px-3.5 py-2 text-xs font-bold text-[#0d2433] cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5 text-[#0a74b5]" />
                      <span>Farmer Requests CSV ({overview?.farmerRequests.length ?? 0})</span>
                    </button>
                    <button
                      type="button"
                      disabled={!overview?.inquiries?.length}
                      onClick={() =>
                        downloadCsvFile(
                          `limuru-inquiries-${new Date().toISOString().slice(0, 10)}.csv`,
                          ['Inquiry ID', 'Created At', 'Name', 'Email', 'Topic', 'Status', 'Message'],
                          (overview?.inquiries ?? []).map((i) => [
                            i.inquiryId, i.createdAt, i.name, i.email, i.topic, i.status, i.message,
                          ])
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#eef8fe] border border-[#c3e8fb] px-3.5 py-2 text-xs font-bold text-[#0d2433] cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5 text-[#0a74b5]" />
                      <span>Inquiries CSV ({overview?.inquiries.length ?? 0})</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Visual Photo Picker Modal */}
      {pickerTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Choose image for ${pickerTarget.label}`}
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-[#0d2433]/75 backdrop-blur-xs"
          onClick={() => setPickerTarget(null)}
        >
          <div
            className="w-full max-w-3xl bg-white rounded-2xl border border-[#c3e8fb] shadow-2xl overflow-hidden max-h-[82vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-5 border-b border-[#eef8fe] flex items-center justify-between">
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-[#0a74b5]">
                  Media Library
                </div>
                <h3 className="text-base font-bold text-[#0d2433]">
                  Select Image for {pickerTarget.label}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPickerTarget(null)}
                className="px-3 py-1.5 rounded-lg bg-[#eef8fe] text-xs font-bold text-[#0d2433] cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {combinedImageLibrary.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => {
                    pickerTarget.onSelect(img.url);
                    setPickerTarget(null);
                  }}
                  className="text-left rounded-xl border border-[#c3e8fb] hover:border-[#0a74b5] bg-[#eef8fe]/40 overflow-hidden cursor-pointer transition-all hover:shadow-md"
                >
                  <div className="aspect-[4/3] bg-white overflow-hidden">
                    <ResilientImage
                      src={img.url}
                      alt={img.label}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-2 text-[11px] font-bold text-[#0d2433] truncate">
                    {img.label}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
