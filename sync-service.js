
/**
 * บริการซิงค์ข้อมูลระหว่างระบบหลักและระบบครัว
 */

class SyncService {
    constructor() {
        this.syncInterval = null;
        this.syncUrl = 'data/menu.json'; // URL ของ JSON ที่จะซิงค์
        this.lastSyncTime = null;
    }

    /**
     * เริ่มต้นการซิงค์อัตโนมัติ
     * @param {number} intervalMinutes - ช่วงเวลาซิงค์ (นาที)
     */
    startAutoSync(intervalMinutes = 5) {
        if (this.syncInterval) {
            clearInterval(this.syncInterval);
        }
        
        console.log(`🔄 เริ่มการซิงค์อัตโนมัติทุก ${intervalMinutes} นาที`);
        
        // ซิงค์ทันทีครั้งแรก
        this.syncData();
        
        // ตั้งเวลาซิงค์อัตโนมัติ
        this.syncInterval = setInterval(() => {
            this.syncData();
        }, intervalMinutes * 60 * 1000);
    }

    /**
     * หยุดการซิงค์อัตโนมัติ
     */
    stopAutoSync() {
        if (this.syncInterval) {
            clearInterval(this.syncInterval);
            this.syncInterval = null;
            console.log('⏹️ หยุดการซิงค์อัตโนมัติ');
        }
    }

    /**
     * ซิงค์ข้อมูลจากระบบครัว
     */
    async syncData() {
        try {
            console.log('🔄 กำลังซิงค์ข้อมูลจากระบบครัว...');
            
            const response = await fetch(this.syncUrl, {
                cache: 'no-cache',
                headers: {
                    'Cache-Control': 'no-cache'
                }
            });
            
            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }
            
            const data = await response.json();
            this.lastSyncTime = new Date();
            
            console.log(`✅ ซิงค์ข้อมูลสำเร็จ: ${data.menuItems?.length || 0} รายการ`);
            
            // แจ้งเตือนการซิงค์สำเร็จ
            this.notifySyncSuccess(data);
            
            return {
                success: true,
                data: data,
                timestamp: this.lastSyncTime
            };
            
        } catch (error) {
            console.error('❌ ซิงค์ข้อมูลล้มเหลว:', error);
            
            // แจ้งเตือนการซิงค์ล้มเหลว
            this.notifySyncError(error);
            
            return {
                success: false,
                error: error.message,
                timestamp: new Date()
            };
        }
    }

    /**
     * แจ้งเตือนการซิงค์สำเร็จ
     */
    notifySyncSuccess(data) {
        const event = new CustomEvent('syncSuccess', {
            detail: {
                data: data,
                timestamp: this.lastSyncTime,
                itemCount: data.menuItems?.length || 0
            }
        });
        document.dispatchEvent(event);
    }

    /**
     * แจ้งเตือนการซิงค์ล้มเหลว
     */
    notifySyncError(error) {
        const event = new CustomEvent('syncError', {
            detail: {
                error: error.message,
                timestamp: new Date()
            }
        });
        document.dispatchEvent(event);
    }

    /**
     * ตั้งค่า URL สำหรับซิงค์
     */
    setSyncUrl(url) {
        this.syncUrl = url;
        console.log(`🔗 ตั้งค่า URL ซิงค์เป็น: ${url}`);
    }

    /**
     * ดึงข้อมูลการซิงค์ล่าสุด
     */
    getLastSyncInfo() {
        return {
            lastSyncTime: this.lastSyncTime,
            syncUrl: this.syncUrl,
            isSyncing: this.syncInterval !== null
        };
    }

    /**
     * ตรวจสอบการอัพเดทของ JSON
     */
    async checkForUpdates() {
        try {
            const response = await fetch(this.syncUrl, {
                method: 'HEAD',
                cache: 'no-cache'
            });
            
            if (!response.ok) return false;
            
            const lastModified = response.headers.get('last-modified');
            return {
                hasUpdate: lastModified && (!this.lastSyncTime || new Date(lastModified) > this.lastSyncTime),
                lastModified: lastModified
            };
            
        } catch (error) {
            console.error('❌ ตรวจสอบการอัพเดทล้มเหลว:', error);
            return { hasUpdate: false, error: error.message };
        }
    }
}

// สร้าง instance เดียว
const syncService = new SyncService();

export default syncService;