import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import type {
  AuthUser,
  BulkQuoteReceipt,
  ContactInquiryRecord,
  FarmerServiceRequestRecord,
  OrderReceipt,
} from '../types/dairy';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, (firebaseConfig as Record<string, any>).firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const BOOTSTRAPPED_ADMIN_EMAIL = 'nduurapeter@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    console.debug('Firebase initial connection test:', error instanceof Error ? error.message : error);
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}

export function toAuthUser(fbUser: FirebaseUser): AuthUser {
  const email = (fbUser.email || '').trim().toLowerCase();
  const displayName =
    fbUser.displayName?.trim() ||
    email.split('@')[0]?.replace(/[._-]+/g, ' ') ||
    'Limuru Shopper';
  return {
    uid: fbUser.uid,
    email,
    displayName,
    signedInAt: new Date().toISOString(),
    verified: fbUser.emailVerified,
    provider: 'google',
  };
}

export async function signInWithGooglePopup(): Promise<AuthUser> {
  const result = await signInWithPopup(auth, googleProvider);
  const authUser = toAuthUser(result.user);
  if (result.user.emailVerified) {
    await upsertUserProfileToFirestore(result.user);
  }
  return authUser;
}

export async function signInWithGoogleDrivePopup(): Promise<{ authUser: AuthUser; accessToken: string }> {
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/drive.file');
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const accessToken = credential?.accessToken;
  if (!accessToken) {
    throw new Error('Could not obtain Google Drive access token from Google sign-in.');
  }
  const authUser = toAuthUser(result.user);
  if (result.user.emailVerified) {
    await upsertUserProfileToFirestore(result.user);
  }
  return { authUser, accessToken };
}

export async function signOutFirebase(): Promise<void> {
  await firebaseSignOut(auth);
}

export function isFirebaseAdminUser(user: FirebaseUser | null | undefined): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.trim().toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL
  );
}

function clampStr(value: unknown, maxLen: number): string {
  return String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

export async function upsertUserProfileToFirestore(
  fbUser: FirebaseUser
): Promise<void> {
  if (!fbUser.uid || !fbUser.email || !fbUser.emailVerified) return;
  const path = `users/${fbUser.uid}`;
  try {
    await setDoc(
      doc(db, 'users', fbUser.uid),
      {
        uid: fbUser.uid,
        email: clampStr(fbUser.email.toLowerCase(), 160),
        displayName: clampStr(
          fbUser.displayName || fbUser.email.split('@')[0] || 'Member',
          120
        ),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    // Non-fatal if profile doc already exists with stricter update rule
    console.debug('User profile sync skipped:', path, err);
  }
}

export async function saveOrderToFirestore(order: OrderReceipt): Promise<void> {
  const current = auth.currentUser;
  if (!current || !current.emailVerified || !order.orderNumber) return;

  const path = `orders/${order.orderNumber}`;
  const cleanItems = order.items.slice(0, 25).map((item) => ({
    name: clampStr(item.name, 120),
    size: clampStr(item.size, 16),
    quantity: Math.min(200, Math.max(1, Math.floor(Number(item.quantity) || 1))),
    lineTotalKes: Math.max(0, Number(item.lineTotalKes) || 0),
  }));

  try {
    await setDoc(doc(db, 'orders', order.orderNumber), {
      orderNumber: clampStr(order.orderNumber, 24),
      uid: current.uid,
      customerName: clampStr(order.customerName, 120),
      customerEmail: clampStr(
        (order.customerEmail || current.email || '').toLowerCase(),
        160
      ),
      phone: clampStr(order.phone, 32),
      address: clampStr(order.address, 240),
      deliveryZoneId: order.deliveryZoneId ?? 'kiambu-ruaka',
      deliveryZoneLabel: clampStr(
        order.deliveryZoneLabel || 'Kiambu Town, Ruaka & Kikuyu',
        120
      ),
      deliveryWindowId: order.deliveryWindowId ?? 'morning',
      deliveryWindowLabel: clampStr(
        order.deliveryWindowLabel || 'Morning Route (8:00 AM – 11:30 AM)',
        120
      ),
      status: order.status ?? 'confirmed',
      estimatedDelivery: clampStr(
        order.estimatedDelivery || 'Chilled Van Dispatch',
        160
      ),
      paymentMethod: order.paymentMethod === 'cash' ? 'cash' : 'mpesa',
      paymentStatus: order.paymentStatus ?? 'pending',
      ...(order.mpesaReceiptNumber
        ? { mpesaReceiptNumber: clampStr(order.mpesaReceiptNumber, 40) }
        : {}),
      ...(order.paymentMessage
        ? { paymentMessage: clampStr(order.paymentMessage, 240) }
        : {}),
      items: cleanItems,
      subtotalKes: Math.max(0, Number(order.subtotalKes) || 0),
      deliveryFeeKes: Math.max(0, Number(order.deliveryFeeKes) || 0),
      totalKes: Math.max(0, Number(order.totalKes) || 0),
      placedAt: clampStr(order.placedAt || new Date().toLocaleString(), 64),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderDispatchStatusInFirestore(
  orderNumber: string,
  status: NonNullable<OrderReceipt['status']>,
  estimatedDelivery?: string
): Promise<void> {
  const path = `orders/${orderNumber}`;
  try {
    await updateDoc(doc(db, 'orders', orderNumber), {
      status,
      ...(estimatedDelivery
        ? { estimatedDelivery: clampStr(estimatedDelivery, 160) }
        : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeUserOrdersFromFirestore(
  uid: string,
  onData: (orders: OrderReceipt[]) => void
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, 'orders'), where('uid', '==', uid), limit(50));
  return onSnapshot(
    q,
    (snapshot) => {
      const records = snapshot.docs
        .map((d) => {
          const raw = d.data() as OrderReceipt & {
            createdAt?: { toMillis?: () => number };
          };
          return {
            ...raw,
            _sortMs:
              typeof raw.createdAt?.toMillis === 'function'
                ? raw.createdAt.toMillis()
                : Date.parse(raw.placedAt || '') || 0,
          };
        })
        .sort((a, b) => b._sortMs - a._sortMs)
        .map(({ _sortMs: _unused, ...rest }) => rest as OrderReceipt);
      onData(records);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeAllOrdersForAdminFromFirestore(
  onData: (orders: OrderReceipt[]) => void
): Unsubscribe {
  const path = 'orders';
  const q = query(
    collection(db, 'orders'),
    orderBy('createdAt', 'desc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const records = snapshot.docs.map((d) => d.data() as OrderReceipt);
      onData(records);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function saveQuoteToFirestore(quote: BulkQuoteReceipt): Promise<void> {
  const current = auth.currentUser;
  if (!current || !current.emailVerified || !quote.quoteNumber) return;

  const path = `quotes/${quote.quoteNumber}`;
  try {
    await setDoc(doc(db, 'quotes', quote.quoteNumber), {
      quoteNumber: clampStr(quote.quoteNumber, 24),
      uid: current.uid,
      organizationName: clampStr(quote.organizationName, 140),
      contactName: clampStr(quote.contactName, 120),
      phone: clampStr(quote.phone, 32),
      deliveryZoneId: quote.deliveryZoneId,
      deliveryZoneLabel: clampStr(quote.deliveryZoneLabel, 120),
      estimatedDelivery: clampStr(quote.estimatedDelivery, 160),
      items: quote.items.slice(0, 20),
      retailEquivalentKes: Math.max(0, Number(quote.retailEquivalentKes) || 0),
      estimatedTotalKes: Math.max(0, Number(quote.estimatedTotalKes) || 0),
      totalSavingsKes: Math.max(0, Number(quote.totalSavingsKes) || 0),
      notes: clampStr(quote.notes || '', 400),
      status: 'requested',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveFarmerRequestToFirestore(
  record: FarmerServiceRequestRecord
): Promise<void> {
  const current = auth.currentUser;
  if (!current || !current.emailVerified) return;

  const path = `farmerRequests/${record.requestId}`;
  try {
    await setDoc(doc(db, 'farmerRequests', record.requestId), {
      requestId: clampStr(record.requestId, 64),
      uid: current.uid,
      memberNumber: clampStr(record.memberNumber || '', 40),
      farmerName: clampStr(record.farmerName, 120),
      phone: clampStr(record.phone, 32),
      routeArea: clampStr(record.routeArea, 120),
      serviceType: record.serviceType,
      quantityOrHerdSize: clampStr(record.quantityOrHerdSize || '', 80),
      notes: clampStr(record.notes || '', 500),
      status: 'submitted',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveInquiryToFirestore(
  record: ContactInquiryRecord
): Promise<void> {
  const current = auth.currentUser;
  if (!current || !current.emailVerified) return;

  const path = `inquiries/${record.inquiryId}`;
  try {
    await setDoc(doc(db, 'inquiries', record.inquiryId), {
      inquiryId: clampStr(record.inquiryId, 64),
      uid: current.uid,
      name: clampStr(record.name, 120),
      email: clampStr(record.email.toLowerCase(), 160),
      phone: clampStr(record.phone || '', 32),
      topic: record.topic,
      message: clampStr(record.message, 1000),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveNewsletterToFirestore(email: string): Promise<void> {
  const current = auth.currentUser;
  if (!current || !current.emailVerified) return;
  const subId = `sub-${current.uid}`.slice(0, 128);
  const path = `newsletter/${subId}`;
  try {
    await setDoc(doc(db, 'newsletter', subId), {
      uid: current.uid,
      email: clampStr(email.toLowerCase(), 160),
      subscribedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}
