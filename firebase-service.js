/**
 * บริการจัดการ Firebase (Production-ready)
 * เชื่อมต่อกับ Firestore, Auth, และบริการอื่นๆ
 */

import { db, auth } from './firebase-config.js';
import { 
    collection, 
    query, 
    where, 
    orderBy, 
    getDocs, 
    getDoc, 
    doc, 
    addDoc, 
    updateDoc,
    onSnapshot,
    serverTimestamp 
} from "https://www.gstatic.com/firebasejs/9.22.2/firebase-firestore.js";
import { 
    signInWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/9.22.2/firebase-auth.js";

class FirebaseService {
    constructor() {
        this.currentShop = 'ป้าสี';
        this.menuItemsCache = new Map();
        this.currentUser = null;
        
        // ฟังสถานะการเข้าสู่ระบบ
        this.setupAuthListener();
    }
    
    /**
     * ตั้งค่า listener สำหรับสถานะการเข้าสู่ระบบ
     */
    setupAuthListener() {
        onAuthStateChanged(auth, (user) => {
            this.currentUser = user;
            console.log('👤 สถานะผู้ใช้:', user ? 'เข้าสู่ระบบแล้ว' : 'ยังไม่ได้เข้าสู่ระบบ');
            
            if (user) {
                // อัพเดทข้อมูลผู้ใช้ใน Firestore
                this.updateUserLastLogin(user.uid);
            }
        });
    }
    
    /**
     * อัพเดทเวลาล็อกอินล่าสุดของผู้ใช้
     */
    async updateUserLastLogin(userId) {
        try {
            const userRef = doc(db, 'users', userId);
            await updateDoc(userRef, {
                lastLogin: serverTimestamp(),
                updatedAt: serverTimestamp()
            });
        } catch (error) {
            console.warn('⚠️ ไม่สามารถอัพเดทเวลาล็อกอิน:', error);
        }
    }
    
    /**
     * เข้าสู่ระบบด้วยอีเมลและรหัสผ่าน
     */
    async login(email, password) {
        try {
            const userCredential = await signInWithEmailAndPassword(auth, email, password);
            const user = userCredential.user;
            
            // บันทึกประวัติการเข้าสู่ระบบ
            await this.logLoginActivity(user.uid, 'login');
            
            return {
                success: true,
                user: {
                    uid: user.uid,
                    email: user.email,
                    displayName: user.displayName
                }
            };
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการเข้าสู่ระบบ:', error);
            return {
                success: false,
                error: this.getAuthErrorMessage(error.code)
            };
        }
    }
    
    /**
     * ออกจากระบบ
     */
    async logout() {
        try {
            if (this.currentUser) {
                await this.logLoginActivity(this.currentUser.uid, 'logout');
            }
            await signOut(auth);
            return { success: true };
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการออกจากระบบ:', error);
            return { success: false, error: error.message };
        }
    }
    
    /**
     * บันทึกประวัติการเข้าสู่ระบบ
     */
    async logLoginActivity(userId, action) {
        try {
            const logRef = collection(db, 'loginLogs');
            await addDoc(logRef, {
                userId,
                action,
                timestamp: serverTimestamp(),
                userAgent: navigator.userAgent
            });
        } catch (error) {
            console.warn('⚠️ ไม่สามารถบันทึกประวัติการเข้าสู่ระบบ:', error);
        }
    }
    
    /**
     * แปลงรหัสข้อผิดพลาด Authentication เป็นข้อความไทย
     */
    getAuthErrorMessage(errorCode) {
        const messages = {
            'auth/invalid-email': 'อีเมลไม่ถูกต้อง',
            'auth/user-disabled': 'บัญชีผู้ใช้ถูกระงับ',
            'auth/user-not-found': 'ไม่พบผู้ใช้',
            'auth/wrong-password': 'รหัสผ่านไม่ถูกต้อง',
            'auth/too-many-requests': 'พยายามเข้าสู่ระบบเกินจำนวนที่กำหนด',
            'auth/network-request-failed': 'ปัญหาเครือข่าย กรุณาลองใหม่อีกครั้ง'
        };
        return messages[errorCode] || 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ';
    }
    
    /**
     * ดึงข้อมูลร้านค้าจาก Firestore
     */
    async getShops() {
        try {
            console.log('📡 กำลังโหลดข้อมูลร้านค้า...');
            
            const shopsRef = collection(db, 'shops');
            const q = query(
                shopsRef,
                where('isActive', '==', true),
                orderBy('order', 'asc'),
                orderBy('name', 'asc')
            );
            
            const snapshot = await getDocs(q);
            
            const shops = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            
            console.log(`✅ โหลดข้อมูลร้านค้าสำเร็จ: ${shops.length} ร้าน`);
            return shops;
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการโหลดร้านค้า:', error);
            throw error; // โยน error ต่อไปให้ module จัดการ
        }
    }
    
    /**
     * ดึงเมนูตามหมวดหมู่และร้าน
     */
    async getMenuItemsByCategory(category, shop) {
        try {
            const cacheKey = `${shop}_${category}`;
            
            // ตรวจสอบ cache (ลดการอ่าน Firestore ซ้ำซ้อน)
            if (this.menuItemsCache.has(cacheKey)) {
                const cached = this.menuItemsCache.get(cacheKey);
                // ตรวจสอบว่า cache ไม่เก่าเกิน 5 นาที
                if (Date.now() - cached.timestamp < 5 * 60 * 1000) {
                    console.log('📦 ใช้ข้อมูลเมนูจาก cache');
                    return cached.data;
                }
            }
            
            console.log(`📡 กำลังโหลดเมนูสำหรับร้าน: ${shop}, หมวดหมู่: ${category}`);
            
            const menuRef = collection(db, 'menuItems');
            let q = query(
                menuRef,
                where('shop', '==', shop),
                where('available', '==', true)
            );
            
            if (category !== 'all') {
                q = query(q, where('category', '==', category));
            }
            
            const snapshot = await getDocs(q);
            
            const items = snapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            
            // บันทึกลง cache
            this.menuItemsCache.set(cacheKey, {
                data: items,
                timestamp: Date.now()
            });
            
            console.log(`✅ โหลดเมนูสำเร็จ: ${items.length} รายการ`);
            return items;
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการโหลดเมนู:', error);
            throw error;
        }
    }
    
    /**
     * สร้างคำสั่งซื้อใหม่
     */
    async createOrder(orderData, shop) {
        try {
            console.log('🛒 กำลังสร้างคำสั่งซื้อใหม่...');
            
            // สร้างเลขที่คำสั่งซื้อ
            const orderNumber = this.generateOrderNumber();
            
            const orderWithMetadata = {
                ...orderData,
                shop: shop,
                orderNumber: orderNumber,
                status: 'pending_payment',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
                customerId: this.currentUser?.uid || 'anonymous',
                customerEmail: this.currentUser?.email || 'guest@example.com'
            };
            
            // บันทึกคำสั่งซื้อ
            const ordersRef = collection(db, 'orders');
            const orderDoc = await addDoc(ordersRef, orderWithMetadata);
            
            // สร้างการชำระเงิน
            const paymentId = `PAY${Date.now()}${Math.floor(Math.random() * 1000)}`;
            const paymentData = {
                orderId: orderDoc.id,
                orderNumber: orderNumber,
                amount: orderData.total,
                shop: shop,
                status: 'pending',
                createdAt: serverTimestamp(),
                expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(), // 30 นาที
                paymentMethod: 'promptpay',
                customerId: this.currentUser?.uid || 'anonymous'
            };
            
            // บันทึกข้อมูลการชำระเงิน
            const paymentsRef = collection(db, 'payments');
            const paymentDoc = doc(paymentsRef, paymentId);
            await updateDoc(paymentDoc, paymentData);
            
            console.log(`✅ สร้างคำสั่งซื้อสำเร็จ! เลขที่: ${orderNumber}`);
            
            return {
                success: true,
                orderId: orderDoc.id,
                paymentId: paymentId,
                orderNumber: orderNumber,
                total: orderData.total
            };
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการสร้างคำสั่งซื้อ:', error);
            throw error;
        }
    }
    
    /**
     * ดึงข้อมูลการชำระเงิน
     */
    async getPayment(paymentId) {
        try {
            const paymentRef = doc(db, 'payments', paymentId);
            const paymentDoc = await getDoc(paymentRef);
            
            if (paymentDoc.exists()) {
                const data = paymentDoc.data();
                return { 
                    id: paymentDoc.id, 
                    ...data,
                    // แปลง Firestore Timestamp เป็น Date
                    createdAt: data.createdAt?.toDate?.() || new Date(),
                    expiresAt: data.expiresAt ? new Date(data.expiresAt) : null
                };
            }
            return null;
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการดึงข้อมูลการชำระเงิน:', error);
            throw error;
        }
    }
    
    /**
     * ฟังการเปลี่ยนแปลงเมนูแบบ real-time
     */
    listenToMenuChanges(callback, shop) {
        try {
            const menuRef = collection(db, 'menuItems');
            const q = query(
                menuRef,
                where('shop', '==', shop),
                where('available', '==', true),
                orderBy('name')
            );
            
            const unsubscribe = onSnapshot(q, (snapshot) => {
                const items = snapshot.docs.map(doc => ({
                    id: doc.id,
                    ...doc.data()
                }));
                
                // อัพเดท cache สำหรับหมวดหมู่ทั้งหมด
                const cacheKey = `${shop}_all`;
                this.menuItemsCache.set(cacheKey, {
                    data: items,
                    timestamp: Date.now()
                });
                
                callback(items);
            }, (error) => {
                console.error('❌ เกิดข้อผิดพลาดในการฟังการเปลี่ยนแปลงเมนู:', error);
            });
            
            return unsubscribe;
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการตั้งค่าฟังการเปลี่ยนแปลง:', error);
            return () => {}; // คืนฟังก์ชันเปล่าถ้าเกิดข้อผิดพลาด
        }
    }
    
    /**
     * ฟังสถานะการชำระเงินแบบ real-time
     */
    listenToPaymentStatus(paymentId, callback) {
        try {
            const paymentRef = doc(db, 'payments', paymentId);
            
            const unsubscribe = onSnapshot(paymentRef, (doc) => {
                if (doc.exists()) {
                    const data = doc.data();
                    callback({ 
                        id: doc.id, 
                        ...data,
                        createdAt: data.createdAt?.toDate?.() || new Date()
                    });
                } else {
                    callback(null);
                }
            }, (error) => {
                console.error('❌ เกิดข้อผิดพลาดในการฟังสถานะการชำระเงิน:', error);
            });
            
            return unsubscribe;
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการตั้งค่าฟังสถานะ:', error);
            return () => {};
        }
    }
    
    /**
     * อัปเดตสถานะการชำระเงิน
     */
    async updatePaymentStatus(paymentId, status, additionalData = {}) {
        try {
            const paymentRef = doc(db, 'payments', paymentId);
            await updateDoc(paymentRef, {
                status: status,
                updatedAt: serverTimestamp(),
                ...additionalData
            });
            
            // ถ้าชำระเงินสำเร็จ ให้อัพเดทสถานะคำสั่งซื้อด้วย
            if (status === 'paid') {
                const payment = await this.getPayment(paymentId);
                if (payment?.orderId) {
                    const orderRef = doc(db, 'orders', payment.orderId);
                    await updateDoc(orderRef, {
                        status: 'paid',
                        paidAt: serverTimestamp(),
                        updatedAt: serverTimestamp()
                    });
                }
            }
            
            console.log(`✅ อัปเดตสถานะการชำระเงิน ${paymentId} เป็น ${status}`);
            return true;
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการอัปเดตสถานะการชำระเงิน:', error);
            throw error;
        }
    }
    
    /**
     * ตั้งค่าร้านปัจจุบัน
     */
    setCurrentShop(shopName) {
        this.currentShop = shopName;
        console.log(`🏪 ตั้งค่าร้านปัจจุบันเป็น: ${shopName}`);
        
        // เคลียร์ cache เมนูเฉพาะร้านนี้
        Array.from(this.menuItemsCache.keys())
            .filter(key => key.startsWith(shopName))
            .forEach(key => this.menuItemsCache.delete(key));
    }
    
    /**
     * สร้างหมายเลขคำสั่งซื้อ
     */
    generateOrderNumber() {
        const now = new Date();
        const dateStr = now.getFullYear().toString().substr(-2) + 
                      (now.getMonth() + 1).toString().padStart(2, '0') + 
                      now.getDate().toString().padStart(2, '0');
        const timeStr = now.getHours().toString().padStart(2, '0') + 
                       now.getMinutes().toString().padStart(2, '0');
        const randomNum = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
        
        return `ORD${dateStr}${timeStr}${randomNum}`;
    }
    
    /**
     * สร้าง QR Code URL สำหรับ PromptPay
     */
    generateQRCodeUrl(paymentId, amount) {
        // ใช้ PromptPay QR Code Generator
        // รูปแบบข้อมูล: https://thaipromptpay.com/
        const promptpayData = `00020101021129370016A0000006770101110213XXXXXXXXX5802TH5303764540${amount.toFixed(2)}6304`;
        
        // ใช้ API ของ Google Charts สำหรับสร้าง QR Code
        const encodedData = encodeURIComponent(promptpayData);
        return `https://chart.googleapis.com/chart?chs=250x250&cht=qr&chl=${encodedData}&choe=UTF-8`;
    }
    
    /**
     * ดึงข้อมูลผู้ใช้ปัจจุบัน
     */
    getCurrentUser() {
        return this.currentUser;
    }
    
    /**
     * ตรวจสอบว่าผู้ใช้เข้าสู่ระบบแล้วหรือไม่
     */
    isAuthenticated() {
        return this.currentUser !== null;
    }
}

// สร้าง instance เดียวของ FirebaseService
const firebaseService = new FirebaseService();

export default firebaseService;