import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  CloudUpload,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Image as ImageIcon,
  KeyRound,
  Layers,
  Lock,
  Newspaper,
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
  CmsModuleLayout,
  CmsModulePlacement,
  CmsPageTarget,
  ContactInquiryRecord,
  CustomPageModule,
  FarmerServiceRequestRecord,
  OrderReceipt,
  PageRoute,
  SiteEditableContent,
} from '../types/dairy';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  signInWithGoogleDrivePopup,
  subscribeAllOrdersForAdminFromFirestore,
  updateOrderDispatchStatusInFirestore,
} from '../lib/firebase';
import { useSiteContent } from '../context/SiteContentContext';
import { COOP_STOCK_IMAGE_LIBRARY } from '../utils/siteContent';
import { buildApiHeaders, resolveApiUrl, resolveAssetUrl } from '../utils/wpConfig';
import { ResilientImage } from './BrandMark';

interface AdminDispatchPageProps {
  authUser: AuthUser | null;
  sessionToken?: string | null;
  onNavigate: (page: PageRoute) => void;
}

type CpanelTab = 'overview' | 'content' | 'media' | 'modules' | 'orders' | 'farmers' | 'inquiries' | 'backup';
type ContentSubSection = 'home' | 'about' | 'footer';

const PAGE_TARGET_OPTIONS: Array<{ value: CmsPageTarget; label: string }> = [
  { value: 'home', label: 'Homepage' },
  { value: 'about', label: 'About Us & Leadership' },
  { value: 'farmer-services', label: 'Farmer Services' },
  { value: 'certifications', label: 'Certifications' },
  { value: 'shop', label: 'Shop & Wholesale' },
  { value: 'gallery', label: 'Photo Gallery' },
  { value: 'media', label: 'Media Centre' },
];

const CTA_ROUTE_OPTIONS: Array<{ value: PageRoute; label: string }> = [
  { value: 'shop', label: 'Shop Catalog' },
  { value: 'about', label: 'About Us' },
  { value: 'farmer-services', label: 'Farmer Services' },
  { value: 'certifications', label: 'Certifications' },
  { value: 'gallery', label: 'Photo Gallery' },
  { value: 'media', label: 'Media Centre' },
  { value: 'home', label: 'Homepage' },
];

const LAYOUT_OPTIONS: Array<{ value: CmsModuleLayout; label: string; hint: string }> = [
  { value: 'feature-split', label: 'Split Story & Photo', hint: 'Balanced 2-column section with framed image' },
  { value: 'banner-callout', label: 'Deep Navy Callout Banner', hint: 'Full-width announcement strip with CTA' },
  { value: 'spotlight-card', label: 'Spotlight Card', hint: 'Elevated sky-tinted feature card' },
];

function cloneSiteContent(src: SiteEditableContent): SiteEditableContent {
  return JSON.parse(JSON.stringify(src)) as SiteEditableContent;
}

export function AdminDispatchPage({
  authUser,
  sessionToken = null,
  onNavigate,
}: AdminDispatchPageProps) {
  const { siteContent, saveSiteContent, uploadSiteImage, resetSiteContent } = useSiteContent();

  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [emailAdminUnlocked, setEmailAdminUnlocked] = useState(false);
  const [unlockedActor, setUnlockedActor] = useState<string>('');
  const [passcode, setPasscode] = useState('');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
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

  // Custom Module Builder Form
  const [editingModuleId, setEditingModuleId] = useState<string | null>(null);
  const [modPage, setModPage] = useState<CmsPageTarget>('home');
  const [modPlacement, setModPlacement] = useState<CmsModulePlacement>('bottom');
  const [modLayout, setModLayout] = useState<CmsModuleLayout>('feature-split');
  const [modEyebrow, setModEyebrow] = useState('Cooperative Update');
  const [modTitle, setModTitle] = useState('');
  const [modBody, setModBody] = useState('');
  const [modImage, setModImage] = useState('');
  const [modImageCaption, setModImageCaption] = useState('');
  const [modCtaLabel, setModCtaLabel] = useState('');
  const [modCtaRoute, setModCtaRoute] = useState<PageRoute>('shop');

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

  useEffect(() => {
    const headers: Record<string, string> = {};
    if (sessionToken) headers['Authorization'] = `Bearer ${sessionToken}`;
    fetch(resolveApiUrl('/api/admin/status'), {
      credentials: 'same-origin',
      headers: buildApiHeaders(headers),
    })
      .then((res) => res.json())
      .then((data: { authenticated?: boolean; actor?: string; needsSetup?: boolean }) => {
        setNeedsSetup(Boolean(data.needsSetup));
        if (data.authenticated) {
          setEmailAdminUnlocked(true);
          setUnlockedActor(data.actor || BOOTSTRAPPED_ADMIN_EMAIL);
        }
      })
      .catch(() => {});
  }, [sessionToken, authUser?.email]);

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
    setSuccessMsg(message);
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
    setSuccessMsg('Restored default Limuru Dairy copy while keeping uploaded images.');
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

  const resetModuleForm = () => {
    setEditingModuleId(null);
    setModPage('home');
    setModPlacement('bottom');
    setModLayout('feature-split');
    setModEyebrow('Cooperative Update');
    setModTitle('');
    setModBody('');
    setModImage('');
    setModImageCaption('');
    setModCtaLabel('');
    setModCtaRoute('shop');
  };

  const handleSaveCustomModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modTitle.trim() || !modBody.trim()) {
      setError('Module heading and body text are required.');
      return;
    }

    let nextModules: CustomPageModule[];
    if (editingModuleId) {
      nextModules = draft.customModules.map((m) =>
        m.id === editingModuleId
          ? {
              ...m,
              page: modPage,
              placement: modPlacement,
              layout: modLayout,
              eyebrow: modEyebrow.trim() || 'Cooperative Highlight',
              title: modTitle.trim(),
              body: modBody.trim(),
              image: modImage.trim() || undefined,
              imageCaption: modImageCaption.trim() || undefined,
              ctaLabel: modCtaLabel.trim() || undefined,
              ctaRoute: modCtaLabel.trim() ? modCtaRoute : undefined,
            }
          : m
      );
    } else {
      const nextOrder =
        draft.customModules.reduce((max, m) => Math.max(max, m.order), -1) + 1;
      const created: CustomPageModule = {
        id: `mod-${Date.now()}`,
        page: modPage,
        placement: modPlacement,
        layout: modLayout,
        eyebrow: modEyebrow.trim() || 'Cooperative Highlight',
        title: modTitle.trim(),
        body: modBody.trim(),
        image: modImage.trim() || undefined,
        imageCaption: modImageCaption.trim() || undefined,
        ctaLabel: modCtaLabel.trim() || undefined,
        ctaRoute: modCtaLabel.trim() ? modCtaRoute : undefined,
        visible: true,
        order: nextOrder,
      };
      nextModules = [...draft.customModules, created];
    }

    const targetLabel =
      PAGE_TARGET_OPTIONS.find((p) => p.value === modPage)?.label ?? modPage;
    const ok = await commitSiteContent(
      { ...draft, customModules: nextModules },
      editingModuleId
        ? `Updated module on ${targetLabel}.`
        : `Published new module onto ${targetLabel}!`
    );
    if (ok) {
      resetModuleForm();
    }
  };

  const handleMoveModule = async (idx: number, delta: -1 | 1) => {
    const swapIdx = idx + delta;
    if (swapIdx < 0 || swapIdx >= draft.customModules.length) return;
    const next = [...draft.customModules];
    const tmp = next[idx];
    next[idx] = next[swapIdx];
    next[swapIdx] = tmp;
    const reindexed = next.map((m, i) => ({ ...m, order: i }));
    await commitSiteContent({ ...draft, customModules: reindexed }, 'Module order updated.');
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
                Cooperative Site cPanel · Maziwa House
              </div>
              <h1 className="text-xl sm:text-2xl font-bold text-[#0d2433] mt-0.5">
                Site cPanel, Page Modules &amp; Dispatch Admin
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
              <button
                type="button"
                onClick={() => {
                  setAdminToken(null);
                  setEmailAdminUnlocked(false);
                  setOverview(null);
                  setSuccessMsg('');
                }}
                className="rounded-xl px-4 py-2.5 bg-[#0d2433] hover:bg-[#0a74b5] text-white text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors"
              >
                Lock cPanel
              </button>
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
                Owner Google Sign-In
              </div>
              <p className="text-xs text-[#0d2433]/75 leading-relaxed">
                Signed in as <strong>{currentUserEmail || 'Guest'}</strong>. Authorized cooperative owner{' '}
                <strong>{BOOTSTRAPPED_ADMIN_EMAIL}</strong> can also sign in with Google or My Orders Email OTP.
              </p>
              <button
                type="button"
                onClick={() => {
                  void signInWithGoogleDrivePopup().then((res) => {
                    if (res?.accessToken) {
                      setGoogleAccessToken(res.accessToken);
                      if (res.authUser.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
                        setEmailAdminUnlocked(true);
                        setUnlockedActor(res.authUser.email);
                      }
                    }
                  });
                }}
                className="w-full rounded-xl inline-flex items-center justify-center gap-2 bg-[#0d2433] hover:bg-[#0a74b5] text-white text-xs font-bold uppercase tracking-wider px-4 py-3 cursor-pointer transition-colors"
              >
                <User className="w-4 h-4 text-[#8fd5f7]" />
                <span>Sign in with Google ({BOOTSTRAPPED_ADMIN_EMAIL})</span>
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
                  { id: 'media', label: 'Images, Gallery & Media', icon: ImageIcon },
                  { id: 'modules', label: 'Page Modules', icon: Layers },
                  { id: 'orders', label: 'Order Dispatches', icon: Truck },
                  { id: 'farmers', label: 'Farmer Requests', icon: Users },
                  { id: 'inquiries', label: 'Contact Inquiries', icon: HelpCircle },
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
                      <h3 className="text-base font-bold text-[#0d2433]">Custom Page Modules</h3>
                    </div>
                    <p className="text-xs text-[#0d2433]/70 leading-relaxed">
                      Add split story sections, announcement banners, or spotlight cards onto any page instantly.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('modules')}
                      className="w-full rounded-xl bg-[#eef8fe] hover:bg-[#0a74b5] hover:text-white border border-[#c3e8fb] py-2 text-xs font-bold text-[#0d2433] transition-colors cursor-pointer"
                    >
                      Open Modules Builder →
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
                        {draft.home.trustItems.map((item, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/40 p-4 space-y-2.5"
                          >
                            <div className="text-[11px] font-bold uppercase tracking-wider text-[#0a74b5]">
                              Promise #{idx + 1}
                            </div>
                            <input
                              type="text"
                              value={item.title}
                              onChange={(e) => {
                                const next = draft.home.trustItems.map((t, i) =>
                                  i === idx ? { ...t, title: e.target.value } : t
                                );
                                updateDraftHome({ trustItems: next });
                              }}
                              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-sm font-semibold text-[#0d2433]"
                            />
                            <textarea
                              rows={2}
                              value={item.body}
                              onChange={(e) => {
                                const next = draft.home.trustItems.map((t, i) =>
                                  i === idx ? { ...t, body: e.target.value } : t
                                );
                                updateDraftHome({ trustItems: next });
                              }}
                              className="w-full rounded-lg border border-[#c3e8fb] bg-white px-3 py-2 text-xs text-[#0d2433]"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
                    </div>
                  </div>
                )}

                {contentSection === 'about' && (
                  <div className="space-y-6">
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
                        Who We Are &amp; Vision / Mission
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
                                  <span>Copy URL</span>
                                </>
                              )}
                            </button>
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
                          {item.isCustom && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = draft.galleryItems.filter((g) => g.id !== item.id);
                                void commitSiteContent(
                                  { ...draft, galleryItems: next },
                                  'Removed custom gallery photo.'
                                );
                              }}
                              className="p-1.5 rounded-lg bg-[#fef2f2] text-[#991b1b] cursor-pointer"
                              aria-label="Remove gallery photo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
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
                          {art.isCustom && (
                            <button
                              type="button"
                              onClick={() => {
                                const next = draft.mediaArticles.filter((a) => a.id !== art.id);
                                void commitSiteContent(
                                  { ...draft, mediaArticles: next },
                                  'Removed custom article.'
                                );
                              }}
                              className="p-1.5 rounded-lg bg-[#fef2f2] text-[#991b1b] cursor-pointer"
                              aria-label="Delete article"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: CUSTOM PAGE MODULES BUILDER */}
            {activeTab === 'modules' && (
              <div className="space-y-6">
                <div className="bg-white border border-[#c3e8fb] rounded-2xl p-5 sm:p-7 shadow-sm space-y-5">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h2 className="text-base font-bold text-[#0d2433]">
                        {editingModuleId ? 'Edit Custom Page Module' : 'Add a New Module to Any Page'}
                      </h2>
                      <p className="text-xs text-[#0d2433]/70 mt-0.5">
                        Create announcements, seasonal highlights, or photo-and-story sections and place them at the top or bottom of any page.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleSaveCustomModule} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">Target Page</span>
                        <select
                          data-testid="cpanel-module-page-select"
                          value={modPage}
                          onChange={(e) => setModPage(e.target.value as CmsPageTarget)}
                          className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2.5 text-sm font-semibold text-[#0d2433]"
                        >
                          {PAGE_TARGET_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">Placement</span>
                        <select
                          value={modPlacement}
                          onChange={(e) => setModPlacement(e.target.value as CmsModulePlacement)}
                          className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2.5 text-sm font-semibold text-[#0d2433]"
                        >
                          <option value="bottom">Below Main Page Content</option>
                          <option value="top">Near Top of Page</option>
                        </select>
                      </label>

                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">Module Layout</span>
                        <select
                          value={modLayout}
                          onChange={(e) => setModLayout(e.target.value as CmsModuleLayout)}
                          className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2.5 text-sm font-semibold text-[#0d2433]"
                        >
                          {LAYOUT_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">Eyebrow Label</span>
                        <input
                          type="text"
                          value={modEyebrow}
                          onChange={(e) => setModEyebrow(e.target.value)}
                          placeholder="e.g. Seasonal Launch"
                          className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">Module Heading</span>
                        <input
                          type="text"
                          data-testid="cpanel-module-title-input"
                          value={modTitle}
                          onChange={(e) => setModTitle(e.target.value)}
                          placeholder="e.g. New Tigoni Cold-Chain Collection Schedule"
                          className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
                        />
                      </label>
                    </div>

                    <label className="block">
                      <span className="text-xs font-semibold text-[#0d2433]">Module Body Copy</span>
                      <textarea
                        rows={3}
                        data-testid="cpanel-module-body-input"
                        value={modBody}
                        onChange={(e) => setModBody(e.target.value)}
                        placeholder="Write the message or announcement displayed inside this section..."
                        className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
                      />
                    </label>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">
                          Image URL (Optional — shown on Split &amp; Spotlight cards)
                        </span>
                        <div className="mt-1 flex gap-2">
                          <input
                            type="text"
                            value={modImage}
                            onChange={(e) => setModImage(e.target.value)}
                            placeholder="/assets/... or /api/uploads/..."
                            className="flex-1 rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-xs font-mono"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setPickerTarget({
                                label: 'Custom Module Image',
                                onSelect: (url) => setModImage(url),
                              })
                            }
                            className="px-3 py-2 rounded-xl bg-[#0d2433] text-white text-xs font-bold cursor-pointer shrink-0"
                          >
                            Pick Photo
                          </button>
                        </div>
                      </label>
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">Image Caption (Optional)</span>
                        <input
                          type="text"
                          value={modImageCaption}
                          onChange={(e) => setModImageCaption(e.target.value)}
                          placeholder="e.g. Chilled fleet dispatch bay"
                          className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">
                          Action Button Label (Optional)
                        </span>
                        <input
                          type="text"
                          value={modCtaLabel}
                          onChange={(e) => setModCtaLabel(e.target.value)}
                          placeholder="e.g. Explore Shop"
                          className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2 text-sm"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-semibold text-[#0d2433]">Button Links To</span>
                        <select
                          value={modCtaRoute}
                          onChange={(e) => setModCtaRoute(e.target.value as PageRoute)}
                          className="mt-1 w-full rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/50 px-3 py-2.5 text-sm"
                        >
                          {CTA_ROUTE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <div className="flex flex-wrap justify-end gap-2.5 pt-2">
                      {editingModuleId && (
                        <button
                          type="button"
                          onClick={resetModuleForm}
                          className="rounded-xl bg-[#eef8fe] border border-[#c3e8fb] px-4 py-2.5 text-xs font-bold text-[#0d2433] cursor-pointer"
                        >
                          Cancel Edit
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={savingCms}
                        data-testid="cpanel-add-module-btn"
                        className="btn-shine inline-flex items-center gap-2 rounded-xl bg-[#0a74b5] hover:bg-[#0d2433] text-white text-xs font-extrabold uppercase tracking-wider px-5 py-3 cursor-pointer disabled:opacity-60"
                      >
                        <Plus className="w-4 h-4" />
                        <span>
                          {editingModuleId ? 'Update Page Module' : 'Add Module to Page'}
                        </span>
                      </button>
                    </div>
                  </form>
                </div>

                {/* Existing Custom Modules List */}
                <div className="bg-white border border-[#c3e8fb] rounded-2xl p-5 sm:p-7 shadow-sm space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-bold text-[#0d2433]">
                      Active Custom Modules ({draft.customModules.length})
                    </h3>
                  </div>

                  {draft.customModules.length === 0 ? (
                    <p className="text-xs text-[#0d2433]/65 py-6 text-center bg-[#eef8fe]/40 rounded-xl border border-dashed border-[#c3e8fb]">
                      No custom modules created yet. Use the builder above to add a module to any page!
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {draft.customModules.map((mod, idx) => (
                        <div
                          key={mod.id}
                          className="rounded-xl border border-[#c3e8fb] bg-[#eef8fe]/35 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            {mod.image && (
                              <img
                                src={resolveAssetUrl(mod.image)}
                                alt={mod.title}
                                className="w-16 h-12 rounded-lg object-cover border border-[#c3e8fb] shrink-0"
                              />
                            )}
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
                                <span className="px-2 py-0.5 rounded bg-[#0d2433] text-[#8fd5f7]">
                                  {mod.page}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-white border border-[#c3e8fb] text-[#0a74b5]">
                                  {mod.placement}
                                </span>
                                <span className="px-2 py-0.5 rounded bg-white border border-[#c3e8fb] text-[#0d2433]/75">
                                  {mod.layout}
                                </span>
                              </div>
                              <div className="text-sm font-bold text-[#0d2433]">{mod.title}</div>
                              <p className="text-xs text-[#0d2433]/70 line-clamp-2">{mod.body}</p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onNavigate(mod.page)}
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-[#c3e8fb] text-[#0a74b5] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <span>View</span>
                              <ExternalLink className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => void handleMoveModule(idx, -1)}
                              aria-label="Move module up"
                              className="p-1.5 rounded-lg bg-white border border-[#c3e8fb] text-[#0d2433] disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowUp className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === draft.customModules.length - 1}
                              onClick={() => void handleMoveModule(idx, 1)}
                              aria-label="Move module down"
                              className="p-1.5 rounded-lg bg-white border border-[#c3e8fb] text-[#0d2433] disabled:opacity-40 cursor-pointer"
                            >
                              <ArrowDown className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingModuleId(mod.id);
                                setModPage(mod.page);
                                setModPlacement(mod.placement);
                                setModLayout(mod.layout);
                                setModEyebrow(mod.eyebrow);
                                setModTitle(mod.title);
                                setModBody(mod.body);
                                setModImage(mod.image || '');
                                setModImageCaption(mod.imageCaption || '');
                                setModCtaLabel(mod.ctaLabel || '');
                                setModCtaRoute(mod.ctaRoute || 'shop');
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-white border border-[#c3e8fb] text-[#0d2433] text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const next = draft.customModules.map((m) =>
                                  m.id === mod.id ? { ...m, visible: !m.visible } : m
                                );
                                void commitSiteContent(
                                  { ...draft, customModules: next },
                                  `Updated visibility for "${mod.title}".`
                                );
                              }}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer inline-flex items-center gap-1 ${
                                mod.visible
                                  ? 'bg-[#f0fdf4] text-[#15803d]'
                                  : 'bg-[#fef2f2] text-[#991b1b]'
                              }`}
                            >
                              {mod.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
                              <span>{mod.visible ? 'Shown' : 'Hidden'}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const next = draft.customModules.filter((m) => m.id !== mod.id);
                                void commitSiteContent(
                                  { ...draft, customModules: next },
                                  `Deleted module "${mod.title}".`
                                );
                              }}
                              aria-label={`Delete module ${mod.title}`}
                              className="p-1.5 rounded-lg bg-[#fef2f2] text-[#991b1b] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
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
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Truck className="w-5 h-5 text-[#0a74b5]" />
                      <h2 className="text-base font-bold text-[#0d2433]">Live Order Dispatches</h2>
                    </div>
                    <span className="text-xs text-[#0d2433]/60 font-semibold">
                      {mergedOrders.length} orders
                    </span>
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
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-[#0a74b5]" />
                    <h2 className="text-base font-bold text-[#0d2433]">Farmer Service Requests</h2>
                  </div>
                  <span className="text-xs text-[#0d2433]/60 font-semibold">
                    {overview?.farmerRequests.length ?? 0} requests
                  </span>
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
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <HelpCircle className="w-5 h-5 text-[#0a74b5]" />
                    <h2 className="text-base font-bold text-[#0d2433]">Customer &amp; Farmer Inquiries</h2>
                  </div>
                  <span className="text-xs text-[#0d2433]/60 font-semibold">
                    {overview?.inquiries.length ?? 0} inquiries
                  </span>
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

            {/* TAB 5: CLOUD BACKUP */}
            {activeTab === 'backup' && (
              <div className="bg-white border border-[#27a8ec] p-6 sm:p-8 rounded-2xl shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-[#eef8fe] text-[#0a74b5] flex items-center justify-center rounded-xl border border-[#c3e8fb]">
                      <CloudUpload className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-[#0d2433]">
                        Google Drive Cloud Backup &amp; Secrets Checklist
                      </h2>
                      <p className="text-xs text-[#0d2433]/70">
                        Back up all orders, wholesale quotes, farmer requests, and Site cPanel content to Google Drive.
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
