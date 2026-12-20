import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import type { CmsUploadedImage, SiteEditableContent } from '../types/dairy';
import { createDefaultSiteContent } from '../utils/siteContent';
import { buildApiHeaders, resolveApiUrl } from '../utils/wpConfig';

export type SiteContentAuth =
  | string
  | null
  | { adminToken?: string | null; sessionToken?: string | null };

function buildMutationHeaders(auth?: SiteContentAuth): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (typeof auth === 'string' && auth) {
    headers['x-admin-token'] = auth;
  } else if (auth && typeof auth === 'object') {
    if (auth.adminToken) headers['x-admin-token'] = auth.adminToken;
    if (auth.sessionToken) headers['Authorization'] = `Bearer ${auth.sessionToken}`;
  }
  return buildApiHeaders(headers);
}

interface SiteContentContextValue {
  siteContent: SiteEditableContent;
  loaded: boolean;
  refreshSiteContent: () => Promise<void>;
  applySiteContent: (next: SiteEditableContent) => void;
  saveSiteContent: (
    next: SiteEditableContent,
    auth?: SiteContentAuth
  ) => Promise<{ ok: boolean; content?: SiteEditableContent; writtenToCode?: boolean; error?: string }>;
  uploadSiteImage: (
    dataUrl: string,
    label: string,
    auth?: SiteContentAuth
  ) => Promise<{
    ok: boolean;
    image?: CmsUploadedImage;
    uploadedImages?: CmsUploadedImage[];
    error?: string;
  }>;
  resetSiteContent: (
    auth?: SiteContentAuth
  ) => Promise<{ ok: boolean; content?: SiteEditableContent; writtenToCode?: boolean; error?: string }>;
}

const DEFAULT_VALUE: SiteContentContextValue = {
  siteContent: createDefaultSiteContent(),
  loaded: false,
  refreshSiteContent: async () => {},
  applySiteContent: () => {},
  saveSiteContent: async () => ({ ok: false, error: 'Provider unavailable.' }),
  uploadSiteImage: async () => ({ ok: false, error: 'Provider unavailable.' }),
  resetSiteContent: async () => ({ ok: false, error: 'Provider unavailable.' }),
};

const SiteContentContext = createContext<SiteContentContextValue>(DEFAULT_VALUE);

export function SiteContentProvider({ children }: { children: React.ReactNode }) {
  const [siteContent, setSiteContent] = useState<SiteEditableContent>(() =>
    createDefaultSiteContent()
  );
  const [loaded, setLoaded] = useState(false);

  const refreshSiteContent = useCallback(async () => {
    try {
      const res = await fetch(resolveApiUrl('/api/site-content'), {
        credentials: 'same-origin',
        headers: buildApiHeaders({}),
      });
      if (!res.ok) return;
      const ct = res.headers.get('content-type') ?? '';
      if (!ct.includes('application/json')) return;
      const data = (await res.json()) as {
        ok?: boolean;
        content?: SiteEditableContent;
      };
      if (data.content && typeof data.content === 'object') {
        setSiteContent(data.content);
      }
    } catch {
      // Fail open with default content
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void refreshSiteContent();
  }, [refreshSiteContent]);

  const applySiteContent = useCallback((next: SiteEditableContent) => {
    setSiteContent(next);
  }, []);

  const saveSiteContent = useCallback(
    async (next: SiteEditableContent, auth?: SiteContentAuth) => {
      try {
        const res = await fetch(resolveApiUrl('/api/admin/site-content'), {
          method: 'PUT',
          credentials: 'same-origin',
          headers: buildMutationHeaders(auth),
          body: JSON.stringify(next),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          content?: SiteEditableContent;
          writtenToCode?: boolean;
          error?: string;
        };
        if (!res.ok || !data.content) {
          return {
            ok: false,
            error: data.error ?? 'Failed to save Site cPanel changes.',
          };
        }
        setSiteContent(data.content);
        return {
          ok: true,
          content: data.content,
          writtenToCode: Boolean(data.writtenToCode),
        };
      } catch {
        return { ok: false, error: 'Network error while saving content.' };
      }
    },
    []
  );

  const uploadSiteImage = useCallback(
    async (dataUrl: string, label: string, auth?: SiteContentAuth) => {
      try {
        const res = await fetch(resolveApiUrl('/api/admin/upload-image'), {
          method: 'POST',
          credentials: 'same-origin',
          headers: buildMutationHeaders(auth),
          body: JSON.stringify({ dataUrl, label }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          image?: CmsUploadedImage;
          uploadedImages?: CmsUploadedImage[];
          error?: string;
        };
        if (!res.ok || !data.image) {
          return {
            ok: false,
            error: data.error ?? 'Unable to upload image.',
          };
        }
        if (Array.isArray(data.uploadedImages)) {
          setSiteContent((prev) => ({
            ...prev,
            uploadedImages: data.uploadedImages!,
          }));
        }
        return {
          ok: true,
          image: data.image,
          uploadedImages: data.uploadedImages,
        };
      } catch {
        return { ok: false, error: 'Network error while uploading image.' };
      }
    },
    []
  );

  const resetSiteContent = useCallback(async (auth?: SiteContentAuth) => {
    try {
      const res = await fetch(resolveApiUrl('/api/admin/site-content/reset'), {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildMutationHeaders(auth),
        body: JSON.stringify({ confirm: true }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        content?: SiteEditableContent;
        writtenToCode?: boolean;
        error?: string;
      };
      if (!res.ok || !data.content) {
        return {
          ok: false,
          error: data.error ?? 'Failed to reset site content.',
        };
      }
      setSiteContent(data.content);
      return {
        ok: true,
        content: data.content,
        writtenToCode: Boolean(data.writtenToCode),
      };
    } catch {
      return { ok: false, error: 'Network error while resetting content.' };
    }
  }, []);

  return (
    <SiteContentContext.Provider
      value={{
        siteContent,
        loaded,
        refreshSiteContent,
        applySiteContent,
        saveSiteContent,
        uploadSiteImage,
        resetSiteContent,
      }}
    >
      {children}
    </SiteContentContext.Provider>
  );
}

export function useSiteContent() {
  return useContext(SiteContentContext);
}
