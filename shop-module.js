/**
 * โมดูลจัดการร้านค้า (เชื่อม Firestore Real-time)
 */

class ShopModule {
    constructor(firebaseService) {
        this.firebaseService = firebaseService;
        this.shops = [];
        this.currentShop = '';
        this.unsubscribeShops = null;
    }

    /**
     * โหลดข้อมูลร้านค้าจาก Firestore
     */
    async loadShops() {
        try {
            this.shops = await this.firebaseService.getShops();
            
            // ตั้งค่าร้านเริ่มต้น
            this.setInitialShop();
            
            return this.shops;
            
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการโหลดร้านค้า:', error);
            throw error;
        }
    }

    /**
     * ตั้งค่าร้านเริ่มต้น
     */
    setInitialShop() {
        // ลองดึงจาก localStorage ก่อน
        const savedShop = localStorage.getItem('selectedShop');
        
        // ตรวจสอบว่าร้านที่บันทึกไว้ยังอยู่ในรายการหรือไม่
        if (savedShop && this.shops.find(shop => shop.name === savedShop)) {
            this.currentShop = savedShop;
        } else if (this.shops.length > 0) {
            // ใช้ร้านแรกที่มี
            this.currentShop = this.shops[0].name;
        }
        
        // ตั้งค่าร้านใน Firebase Service
        if (this.currentShop) {
            this.firebaseService.setCurrentShop(this.currentShop);
        }
    }

    /**
     * ฟังการเปลี่ยนแปลงร้านค้าแบบ real-time
     */
    listenToShopChanges(callback) {
        // Note: ต้องมี collection 'shops' ใน Firestore
        console.log('📡 เริ่มฟังการเปลี่ยนแปลงร้านค้าแบบ real-time');
        
        // ในกรณีที่ต้องการ real-time updates ต้อง implement onSnapshot
        // โค้ดนี้เป็นตัวอย่างโครงสร้าง
        
        return () => {
            if (this.unsubscribeShops) {
                this.unsubscribeShops();
            }
        };
    }

    /**
     * เปลี่ยนร้านค้า
     */
    changeShop(shopName) {
        const shopExists = this.shops.find(shop => shop.name === shopName);
        
        if (shopExists) {
            this.currentShop = shopName;
            this.firebaseService.setCurrentShop(shopName);
            
            // บันทึกลง localStorage
            localStorage.setItem('selectedShop', shopName);
            
            return true;
        }
        
        return false;
    }

    /**
     * ดึงข้อมูลร้านปัจจุบัน
     */
    getCurrentShop() {
        return this.shops.find(shop => shop.name === this.currentShop) || null;
    }

    /**
     * ดึงร้านค้าที่เปิดอยู่ทั้งหมด
     */
    getActiveShops() {
        return this.shops.filter(shop => shop.isActive !== false);
    }

    /**
     * สร้าง dropdown เลือกร้าน
     */
    renderShopSelector() {
        const activeShops = this.getActiveShops();
        
        if (activeShops.length === 0) {
            return '<option value="">ไม่มีร้านค้าที่เปิดอยู่</option>';
        }

        return activeShops.map(shop => `
            <option value="${shop.name}" ${shop.name === this.currentShop ? 'selected' : ''}>
                ${shop.name} - ${shop.description || 'ไม่มีคำอธิบาย'}
            </option>
        `).join('');
    }

    /**
     * สร้าง HTML แสดงข้อมูลร้านปัจจุบัน
     */
    renderCurrentShopInfo() {
        const shop = this.getCurrentShop();
        if (!shop) {
            return `
                <div class="current-shop-content">
                    <i class="fas fa-store"></i>
                    <div class="shop-details">
                        <span class="shop-name">ไม่พบข้อมูลร้าน</span>
                        <span class="shop-description">กรุณาเลือกร้านค้า</span>
                    </div>
                </div>
            `;
        }
        
        return `
            <div class="current-shop-content">
                <i class="fas fa-store"></i>
                <div class="shop-details">
                    <span class="shop-name">${shop.name}</span>
                    <span class="shop-description">${shop.description || 'ไม่มีคำอธิบาย'}</span>
                    ${shop.openingHours ? `<span class="shop-hours"><i class="fas fa-clock"></i> ${shop.openingHours}</span>` : ''}
                </div>
            </div>
        `;
    }
}

export default ShopModule;