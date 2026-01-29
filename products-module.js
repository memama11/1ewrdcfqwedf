/**
 * โมดูลจัดการสินค้า
 */

class ProductsModule {
    constructor(firebaseService, uiModule) {
        this.firebaseService = firebaseService;
        this.ui = uiModule;
        this.products = [];
        this.currentShop = null;
        console.log('📦 ProductsModule initialized');
    }

    /**
     * ตั้งค่าร้านปัจจุบัน
     */
    setCurrentShop(shopName) {
        this.currentShop = shopName;
        if (this.firebaseService) {
            this.firebaseService.setCurrentShop(shopName);
        }
        console.log(`🏪 ตั้งค่าร้านสำหรับ ProductsModule: ${shopName}`);
    }

    /**
     * โหลดสินค้าทั้งหมด
     */
    async loadProducts() {
        try {
            console.log('📡 กำลังโหลดสินค้าจาก Firebase...');
            
            if (!this.firebaseService || !this.currentShop) {
                throw new Error('Firebase service หรือร้านค้าไม่ได้ตั้งค่า');
            }
            
            const products = await this.firebaseService.getProductsByShop(this.currentShop);
            this.products = products || [];
            
            console.log(`✅ โหลดสินค้าสำเร็จ: ${this.products.length} รายการ`);
            return this.products;
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการโหลดสินค้า:', error);
            this.ui?.showNotification('ไม่สามารถโหลดสินค้าได้', 'error');
            this.products = [];
            return [];
        }
    }

    /**
     * เพิ่มสินค้าใหม่
     */
    async addProduct(productData) {
        try {
            console.log('📝 กำลังเพิ่มสินค้าใหม่...');
            
            if (!this.firebaseService) {
                throw new Error('Firebase service ไม่ได้ตั้งค่า');
            }
            
            const productId = await this.firebaseService.addProduct(productData);
            console.log(`✅ เพิ่มสินค้าสำเร็จ: ${productId}`);
            
            // อัพเดท cache
            this.products.push({
                id: productId,
                ...productData
            });
            
            return productId;
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการเพิ่มสินค้า:', error);
            throw error;
        }
    }

    /**
     * อัปเดตสินค้า
     */
    async updateProduct(productId, updates) {
        try {
            console.log(`📝 กำลังอัปเดตสินค้า: ${productId}`);
            
            if (!this.firebaseService) {
                throw new Error('Firebase service ไม่ได้ตั้งค่า');
            }
            
            const success = await this.firebaseService.updateProduct(productId, updates);
            
            if (success) {
                // อัพเดท cache
                const index = this.products.findIndex(p => p.id === productId);
                if (index !== -1) {
                    this.products[index] = {
                        ...this.products[index],
                        ...updates
                    };
                }
                console.log(`✅ อัปเดตสินค้าสำเร็จ: ${productId}`);
            }
            
            return success;
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการอัปเดตสินค้า:', error);
            throw error;
        }
    }

    /**
     * ลบสินค้า
     */
    async deleteProduct(productId) {
        try {
            console.log(`🗑️ กำลังลบสินค้า: ${productId}`);
            
            if (!this.firebaseService) {
                throw new Error('Firebase service ไม่ได้ตั้งค่า');
            }
            
            // ดึงข้อมูลสินค้าก่อนเพื่อตรวจสอบว่ามีรูปภาพหรือไม่
            const product = this.getProductById(productId);
            let imageUrl = null;
            if (product && product.imageUrl) {
                imageUrl = product.imageUrl;
            }
            
            const success = await this.firebaseService.deleteProduct(productId, imageUrl);
            
            if (success) {
                // อัพเดท cache
                this.products = this.products.filter(p => p.id !== productId);
                console.log(`✅ ลบสินค้าสำเร็จ: ${productId}`);
            }
            
            return success;
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการลบสินค้า:', error);
            throw error;
        }
    }

    /**
     * ดึงสินค้าจาก ID
     */
    getProductById(productId) {
        return this.products.find(p => p.id === productId) || null;
    }

    /**
     * นำเข้าสินค้าจาก JSON
     */
    async importFromJSON(jsonData, options = {}) {
        try {
            console.log('📥 กำลังนำเข้าสินค้าจาก JSON...');
            
            if (!this.firebaseService) {
                throw new Error('Firebase service ไม่ได้ตั้งค่า');
            }
            
            const result = await this.firebaseService.importProductsFromJSON(jsonData, options);
            
            if (result.success) {
                // โหลดข้อมูลใหม่
                await this.loadProducts();
            }
            
            return result;
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการนำเข้าจาก JSON:', error);
            throw error;
        }
    }

    /**
     * ฟังการเปลี่ยนแปลงสินค้าแบบ real-time
     */
    listenToProductChanges(callback, shop) {
        try {
            if (!this.firebaseService) {
                console.warn('⚠️ Firebase service ไม่ได้ตั้งค่า ไม่สามารถฟังการเปลี่ยนแปลงได้');
                return () => {};
            }
            
            console.log(`👂 กำลังฟังการเปลี่ยนแปลงสินค้าสำหรับร้าน: ${shop}`);
            
            return this.firebaseService.listenToProductChanges((products) => {
                this.products = products || [];
                callback(products);
            }, shop);
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการตั้งค่าฟังการเปลี่ยนแปลง:', error);
            return () => {};
        }
    }
}

export default ProductsModule;