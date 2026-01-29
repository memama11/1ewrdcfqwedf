/**
 * บริการจัดการ Storage ด้วย Appwrite Web SDK
 * แทนที่ Firebase Storage ใน firebase-service-v2.js
 */

import { 
    APPWRITE_CONFIG, 
    loadAppwriteSDK,
    createClient,
    createStorage,
    setApiKey 
} from './appwrite-config.js';

class AppwriteStorageService {
    constructor() {
        this.currentShop = 'ป้าเปิ้ลสุดสวย';
        this.bucketId = APPWRITE_CONFIG.bucketId;
        this.client = null;
        this.storage = null;
        this.isInitialized = false;
        console.log('📦 Appwrite Storage Service initialized (not loaded yet)');
    }

    /**
     * โหลดและเตรียม Appwrite SDK
     */
    async initialize() {
        if (this.isInitialized) {
            return true;
        }

        try {
            console.log('🔧 กำลังโหลด Appwrite SDK...');
            
            // โหลด Appwrite SDK
            await loadAppwriteSDK();
            
            // สร้าง client และ storage
            this.client = createClient();
            this.storage = createStorage(this.client);
            
            // ตั้งค่า API Key สำหรับ operations ที่ต้องการสิทธิ์
            setApiKey(this.client);
            
            this.isInitialized = true;
            console.log('✅ Appwrite Storage Service ready to use');
            return true;
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการโหลด Appwrite SDK:', error);
            throw error;
        }
    }

    /**
     * อัปโหลดไฟล์ไปยัง Appwrite Storage
     */
    async uploadFile(file, folder = 'products', fileName = null) {
        try {
            // ตรวจสอบการ initialize
            if (!this.isInitialized) {
                await this.initialize();
            }

            // Validation: ตรวจสอบประเภทไฟล์
            const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
            if (!validTypes.includes(file.type)) {
                throw new Error('ไฟล์รูปภาพต้องเป็นประเภท JPG, PNG, GIF หรือ WebP เท่านั้น');
            }

            // Validation: ตรวจสอบขนาดไฟล์ (max 5MB)
            const maxSize = 5 * 1024 * 1024; // 5MB
            if (file.size > maxSize) {
                throw new Error('ขนาดไฟล์ต้องไม่เกิน 5MB');
            }

            // สร้างชื่อไฟล์ที่ไม่ซ้ำ
            const fileExtension = file.name.split('.').pop();
            const timestamp = Date.now();
            const randomString = Math.random().toString(36).substring(2, 15);
            const finalFileName = fileName || `${timestamp}_${randomString}.${fileExtension}`;
            
            // สร้าง path เต็มใน storage
            const storagePath = `${folder}/${this.currentShop}/${finalFileName}`;
            
            console.log(`📤 กำลังอัปโหลดไฟล์ไปยัง Appwrite: ${storagePath} (${(file.size / 1024).toFixed(2)} KB)`);
            
            // สร้าง unique ID สำหรับไฟล์
            const uniqueId = `${timestamp}_${randomString}`;
            
            // อัปโหลดไฟล์ไปยัง Appwrite Storage
            const result = await this.storage.createFile(
                this.bucketId,
                uniqueId,
                file
            );
            
            console.log(`✅ อัปโหลดไฟล์สำเร็จ: ${result.$id}`);
            
            // สร้าง URL สำหรับเข้าถึงไฟล์
            const fileUrl = this.getFilePreviewUrl(result.$id);
            
            return fileUrl;
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการอัปโหลดไฟล์:', error);
            throw error;
        }
    }

    /**
     * ดึง URL สำหรับดูภาพตัวอย่าง
     */
    getFilePreviewUrl(fileId, width = 600, height = 400) {
        if (!this.storage) {
            throw new Error('Storage service not initialized');
        }
        
        try {
            return this.storage.getFilePreview(
                this.bucketId,
                fileId,
                width,
                height
            );
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการสร้าง preview URL:', error);
            // สร้าง URL พื้นฐาน
            return `${APPWRITE_CONFIG.endpoint}/storage/buckets/${this.bucketId}/files/${fileId}/preview?width=${width}&height=${height}`;
        }
    }

    /**
     * ลบไฟล์จาก Appwrite Storage
     */
    async deleteFile(fileId) {
        try {
            if (!fileId) {
                console.warn('⚠️ ไม่พบ File ID, ข้ามการลบ');
                return false;
            }

            if (!this.isInitialized) {
                await this.initialize();
            }

            console.log(`🗑️ กำลังลบไฟล์จาก Appwrite: ${fileId}`);
            
            await this.storage.deleteFile(this.bucketId, fileId);
            
            console.log(`✅ ลบไฟล์สำเร็จ: ${fileId}`);
            return true;
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการลบไฟล์:', error);
            // ไม่ต้อง throw error เพราะอาจจะไม่ต้องการให้ล้มเหลวทั้ง operation
            return false;
        }
    }

    /**
     * ตรวจสอบว่าเป็น URL ของ Appwrite Storage หรือไม่
     */
    isAppwriteStorageUrl(url) {
        return url && url.includes('appwrite.io');
    }

    /**
     * ดึง File ID จาก URL ของ Appwrite
     */
    extractFileIdFromUrl(url) {
        if (!this.isAppwriteStorageUrl(url)) {
            return null;
        }
        
        // แยก File ID จาก URL
        // ตัวอย่าง: https://cloud.appwrite.io/v1/storage/buckets/[BUCKET_ID]/files/[FILE_ID]/preview
        const match = url.match(/files\/([^\/]+)/);
        return match ? match[1] : null;
    }

    /**
     * อัปโหลดรูปภาพสินค้า
     */
    async uploadProductImage(imageFile, productId) {
        const fileName = productId ? `product_${productId}.${imageFile.name.split('.').pop()}` : null;
        return this.uploadFile(imageFile, 'products', fileName);
    }

    /**
     * ตั้งค่าร้านปัจจุบัน
     */
    setCurrentShop(shopName) {
        this.currentShop = shopName;
        console.log(`🏪 ตั้งค่าร้านปัจจุบันใน Appwrite Storage เป็น: ${shopName}`);
    }

    /**
     * ตรวจสอบการเชื่อมต่อ
     */
    async testConnection() {
        try {
            if (!this.isInitialized) {
                await this.initialize();
            }
            
            // พยายามดึงรายการไฟล์เพื่อทดสอบการเชื่อมต่อ
            const result = await this.storage.listFiles(this.bucketId);
            console.log('✅ Appwrite connection test successful');
            return true;
        } catch (error) {
            console.error('❌ Appwrite connection test failed:', error);
            return false;
        }
    }
}

// สร้าง instance เดียวของ AppwriteStorageService
const appwriteStorageService = new AppwriteStorageService();

export default appwriteStorageService;