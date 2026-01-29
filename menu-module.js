/**
 * โมดูลจัดการเมนูอาหาร
 * ดึงข้อมูลและจัดการแสดงผลเมนูจาก Firebase หรือ JSON
 */

class MenuModule {
    constructor(firebaseService) {
        this.firebaseService = firebaseService;
        this.menuItems = [];
        this.currentFilter = 'all';
        this.currentShop = '';
    }

    /**
     * ตั้งค่าร้านปัจจุบัน
     * @param {string} shopName - ชื่อร้าน
     */
    setCurrentShop(shopName) {
        this.currentShop = shopName;
        console.log(`🏪 MenuModule: ตั้งค่าร้านเป็น ${shopName}`);
    }

    /**
     * ตั้งค่าตัวกรองหมวดหมู่
     * @param {string} category - หมวดหมู่
     */
    setFilter(category) {
        this.currentFilter = category;
        console.log(`🔍 MenuModule: ตั้งค่าตัวกรองหมวดหมู่เป็น ${category}`);
    }

    /**
     * โหลดเมนูจาก Firebase หรือ JSON
     * @returns {Promise<Array>} ข้อมูลเมนู
     */
    async loadMenuItems() {
        try {
            if (this.firebaseService && typeof this.firebaseService.getMenuItemsByCategory === 'function') {
                // ใช้ Firebase
                this.menuItems = await this.firebaseService.getMenuItemsByCategory(
                    this.currentFilter, 
                    this.currentShop
                );
            } else {
                // ใช้ JSON
                await this.loadFromJSON();
            }
            
            return this.menuItems;
        } catch (error) {
            console.error('❌ Error loading menu items:', error);
            return [];
        }
    }

    /**
     * โหลดเมนูจาก JSON
     */
    async loadFromJSON() {
        try {
            const response = await fetch('data/menu.json');
            const data = await response.json();
            
            // กรองเมนูตามร้านและหมวดหมู่
            this.menuItems = data.menuItems.filter(item => {
                // กรองตามร้าน
                if (item.shop !== this.currentShop) return false;
                
                // กรองตามหมวดหมู่ (ถ้าไม่ใช่ทั้งหมด)
                if (this.currentFilter !== 'all' && item.category !== this.currentFilter) {
                    return false;
                }
                
                return true;
            });
            
            console.log(`✅ โหลดเมนูจาก JSON สำเร็จ: ${this.menuItems.length} รายการ`);
        } catch (error) {
            console.error('❌ เกิดข้อผิดพลาดในการโหลด JSON:', error);
            throw error;
        }
    }

    /**
     * ดึงเมนูที่ถูกกรองแล้ว
     * @returns {Array} เมนูที่ถูกกรอง
     */
    getFilteredMenu() {
        if (this.currentFilter === 'all') {
            return this.menuItems;
        }
        return this.menuItems.filter(item => item.category === this.currentFilter);
    }

    /**
     * ค้นหาเมนูด้วยคำค้นหา
     * @param {string} searchTerm - คำค้นหา
     * @returns {Array} ผลลัพธ์การค้นหา
     */
    searchMenu(searchTerm) {
        if (!searchTerm.trim()) {
            return this.getFilteredMenu();
        }
        
        const term = searchTerm.toLowerCase();
        return this.menuItems.filter(item => 
            (item.name && item.name.toLowerCase().includes(term)) ||
            (item.description && item.description.toLowerCase().includes(term))
        );
    }

    /**
     * ดึงหมวดหมู่ทั้งหมดที่มีในเมนู
     * @returns {Array} หมวดหมู่ทั้งหมด
     */
    getAllCategories() {
        const categories = new Set();
        this.menuItems.forEach(item => {
            if (item.category) {
                categories.add(item.category);
            }
        });
        return Array.from(categories);
    }

    /**
     * แปลงชื่อหมวดหมู่จากภาษาอังกฤษเป็นไทย
     * @param {string} category - หมวดหมู่ภาษาอังกฤษ
     * @returns {string} หมวดหมู่ภาษาไทย
     */
    getCategoryName(category) {
        const categories = {
            'food': 'อาหารตามสั่ง',
            'noodle': 'ก๋วยเตี๋ยว',
            'dessert': 'ของหวาน',
            'drink': 'เครื่องดื่ม',
            'isan': 'อาหารอีสาน',
            'all': 'ทั้งหมด'
        };
        return categories[category] || category;
    }

    /**
     * ดึงข้อมูลเมนูตาม ID
     * @param {string} itemId - ID สินค้า
     * @returns {Object|null} ข้อมูลสินค้า
     */
    getMenuItemById(itemId) {
        return this.menuItems.find(item => item.id === itemId) || null;
    }
    
    /**
     * แสดงเมนูใน grid
     * @param {CartModule} cartModule - โมดูลตะกร้า
     * @param {UIModule} uiModule - โมดูล UI
     * @returns {string} HTML ของเมนู
     */
    renderMenuItems(cartModule, uiModule) {
        const filteredItems = this.getFilteredMenu();
        
        if (filteredItems.length === 0) {
            return uiModule.renderEmptyMessage(
                `ไม่มีเมนูในร้าน ${this.currentShop}`,
                'fa-utensils'
            );
        }
        
        return filteredItems.map(item => {
            const cartItem = cartModule.getCartItem(item.id);
            const quantity = cartItem ? cartItem.quantity : 0;
            
            return `
                <div class="product-card">
                    <img src="${item.imageUrl || 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80'}" 
                         alt="${item.name}" 
                         class="product-image"
                         onerror="this.src='https://images.unsplash.com/photo-1555939594-58d7cb561ad1?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80'">
                    <div class="product-info">
                        <div class="product-header">
                            <div class="product-name">${item.name}</div>
                            <div class="product-price">${item.price.toFixed(2)} บาท</div>
                        </div>
                        <p class="product-description">${item.description || ''}</p>
                        <div class="product-category">${this.getCategoryName(item.category)}</div>
                        <div class="shop-badge">${item.shop || this.currentShop}</div>
                        <div class="product-controls">
                            <div class="quantity-controls">
                                <button class="quantity-btn minus" data-id="${item.id}">-</button>
                                <span class="quantity-display">${quantity}</span>
                                <button class="quantity-btn plus" data-id="${item.id}">+</button>
                            </div>
                            <button class="add-to-cart-btn" data-id="${item.id}">
                                ${quantity > 0 ? 'อัปเดต' : 'เพิ่ม'} ในตะกร้า
                            </button>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
    }
}

export default MenuModule;