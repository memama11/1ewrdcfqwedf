/**
 * โมดูลส่งออกข้อมูลจากระบบครัวเป็น JSON
 */

class KitchenExportModule {
    constructor(firebaseService) {
        this.firebaseService = firebaseService;
        console.log('📤 KitchenExportModule initialized');
    }

    /**
     * ส่งออกเมนูทั้งหมดเป็น JSON
     */
    async exportMenuToJSON() {
        try {
            console.log('📤 กำลังส่งออกเมนูเป็น JSON...');
            
            // ดึงข้อมูลร้านค้า
            const shops = await this.firebaseService.getShops();
            
            // ดึงข้อมูลสินค้าทั้งหมด
            const products = await this.firebaseService.getProductsByShop(this.firebaseService.currentShop);
            
            // สร้างโครงสร้าง JSON
            const jsonData = {
                exportedAt: new Date().toISOString(),
                shop: this.firebaseService.currentShop,
                totalProducts: products.length,
                products: products.map(product => ({
                    id: product.id,
                    name: product.name,
                    description: product.description || '',
                    price: product.price,
                    category: product.category || 'food',
                    shop: product.shop || this.firebaseService.currentShop,
                    imageUrl: product.imageUrl || '',
                    available: product.available !== false
                }))
            };
            
            // ดาวน์โหลดไฟล์ JSON
            this.downloadJSON(jsonData, `menu_${this.firebaseService.currentShop}_${Date.now()}.json`);
            
            return {
                success: true,
                message: 'ส่งออกเมนูสำเร็จ',
                data: jsonData
            };
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการส่งออก:', error);
            return {
                success: false,
                message: 'ไม่สามารถส่งออกเมนูได้',
                error: error.message
            };
        }
    }

    /**
     * ดาวน์โหลดไฟล์ JSON
     */
    downloadJSON(data, filename) {
        const jsonString = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonString], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        
        URL.revokeObjectURL(url);
    }

    /**
     * นำเข้าเมนูจาก JSON
     */
    async importMenuFromJSON(jsonData) {
        try {
            console.log('📥 กำลังนำเข้าเมนูจาก JSON...');
            
            // เรียกใช้ฟังก์ชันนำเข้าของ Firebase Service
            const result = await this.firebaseService.importProductsFromJSON(jsonData);
            
            return result;
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการนำเข้า:', error);
            return {
                success: false,
                message: 'ไม่สามารถนำเข้าเมนูได้',
                error: error.message
            };
        }
    }

    /**
     * อัพเดทเมนูจาก JSON ในระบบหลัก
     */
    async syncMenuWithJSON(jsonUrl) {
        try {
            console.log('🔄 กำลังซิงค์เมนูกับ JSON...');
            
            // ดึงข้อมูลจาก URL
            const response = await fetch(jsonUrl);
            const jsonData = await response.json();
            
            // นำเข้าข้อมูล
            const result = await this.importMenuFromJSON(jsonData);
            
            return result;
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการซิงค์:', error);
            return {
                success: false,
                message: 'ไม่สามารถซิงค์เมนูได้',
                error: error.message
            };
        }
    }
}

export default KitchenExportModule;