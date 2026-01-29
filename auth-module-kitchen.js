/**
 * โมดูลการยืนยันตัวตนสำหรับระบบครัว
 * จัดการการเข้าถึงระบบครัวและพื้นที่เฉพาะ
 */

class AuthModuleKitchen {
    constructor() {
        this.defaultPassword = '123'; // รหัสผ่านเริ่มต้น
        this.loadSavedPassword(); // โหลดรหัสผ่านที่บันทึกไว้
        console.log('🔐 AuthModuleKitchen initialized');
    }

    /**
     * ตรวจสอบสิทธิ์การเข้าถึงครัว
     * @returns {boolean} มีสิทธิ์หรือไม่
     */
    hasKitchenAccess() {
        // ตรวจสอบทั้ง sessionStorage และ localStorage
        const sessionAccess = sessionStorage.getItem('kitchenAccess');
        const localAccess = localStorage.getItem('kitchenAccess');
        const sessionTime = sessionStorage.getItem('accessTime');
        const localTime = localStorage.getItem('accessTime');
        
        // ใช้ sessionStorage เป็นหลัก ถ้าไม่มีใช้ localStorage
        const access = sessionAccess || localAccess;
        const accessTime = sessionTime || localTime;
        
        console.log('🔍 ตรวจสอบการเข้าถึงครัว:');
        console.log('- sessionAccess:', sessionAccess);
        console.log('- localAccess:', localAccess);
        console.log('- access:', access);
        console.log('- accessTime:', accessTime);
        
        if (!access || access !== 'granted' || !accessTime) {
            console.log('❌ ไม่มีสิทธิ์เข้าถึงครัว');
            return false;
        }
        
        // ตรวจสอบว่าการเข้าถึงหมดอายุหรือไม่ (8 ชั่วโมง)
        try {
            const now = new Date();
            const accessDate = new Date(accessTime);
            
            // ตรวจสอบว่าเป็นวันที่ถูกต้องหรือไม่
            if (isNaN(accessDate.getTime())) {
                console.log('❌ วันที่ไม่ถูกต้อง');
                return false;
            }
            
            const hoursDiff = (now.getTime() - accessDate.getTime()) / (1000 * 60 * 60);
            console.log('- ผ่านมาแล้ว (ชั่วโมง):', hoursDiff.toFixed(2));
            
            if (hoursDiff > 8) {
                console.log('⌛ การเข้าถึงหมดอายุ (เกิน 8 ชั่วโมง)');
                // ล้างข้อมูลการเข้าถึงที่หมดอายุ
                this.logoutKitchen();
                return false;
            }
            
            console.log('✅ การเข้าถึงยังใช้ได้');
            return true; 
            
        } catch (error) {
            console.error('❌ ข้อผิดพลาดในการตรวจสอบเวลา:', error);
            return false;
        }     
    }

    /**
     * ออกจากระบบครัว
     */
    logoutKitchen() {
        sessionStorage.removeItem('kitchenAccess');
        sessionStorage.removeItem('accessTime');
        localStorage.removeItem('kitchenAccess');
        localStorage.removeItem('accessTime');
        console.log('👋 ออกจากระบบครัวแล้ว');
    }

    /**
     * ตรวจสอบรหัสผ่าน
     * @param {string} inputPassword - รหัสผ่านที่กรอก
     * @returns {Object} ผลลัพธ์การตรวจสอบ
     */
    verifyPassword(inputPassword) {
        console.log('🔐 กำลังตรวจสอบรหัสผ่าน...');
        console.log('- input:', inputPassword);
        console.log('- expected:', this.defaultPassword);
        
        if (inputPassword === this.defaultPassword) {
            // บันทึกข้อมูลใน sessionStorage และ localStorage
            const now = new Date().toISOString();
            sessionStorage.setItem('kitchenAccess', 'granted');
            sessionStorage.setItem('accessTime', now);
            localStorage.setItem('kitchenAccess', 'granted');
            localStorage.setItem('accessTime', now);
            
            console.log('✅ รหัสผ่านถูกต้อง');
            console.log('- sessionStorage set:', sessionStorage.getItem('kitchenAccess'));
            console.log('- localStorage set:', localStorage.getItem('kitchenAccess'));
            
            return {
                success: true,
                message: 'เข้าสู่ระบบสำเร็จ'
            };
        }
        
        console.log('❌ รหัสผ่านไม่ถูกต้อง');
        return {
            success: false,
            message: 'รหัสผ่านไม่ถูกต้อง'
        };
    }

    /**
     * เปลี่ยนรหัสผ่าน
     * @param {string} oldPassword - รหัสผ่านเก่า
     * @param {string} newPassword - รหัสผ่านใหม่
     * @returns {Object} ผลลัพธ์การเปลี่ยนรหัสผ่าน
     */
    changePassword(oldPassword, newPassword) {
        if (oldPassword !== this.defaultPassword) {
            return {
                success: false,
                message: 'รหัสผ่านเก่าไม่ถูกต้อง'
            };
        }
        
        if (newPassword.length < 3) {
            return {
                success: false,
                message: 'รหัสผ่านใหม่ต้องมีความยาวอย่างน้อย 3 ตัวอักษร'
            };
        }
        
        this.defaultPassword = newPassword;
        
        // บันทึกใน localStorage
        try {
            localStorage.setItem('kitchenPassword', newPassword);
            return {
                success: true,
                message: 'เปลี่ยนรหัสผ่านสำเร็จ'
            };
        } catch (e) {
            console.warn('⚠️ ไม่สามารถบันทึกรหัสผ่านใน localStorage ได้');
            return {
                success: false,
                message: 'ไม่สามารถบันทึกรหัสผ่านได้'
            };
        }
    }

    /**
     * โหลดรหัสผ่านที่บันทึกไว้
     */
    loadSavedPassword() {
        try {
            const savedPassword = localStorage.getItem('kitchenPassword');
            if (savedPassword) {
                this.defaultPassword = savedPassword;
                console.log('✅ โหลดรหัสผ่านที่บันทึกไว้แล้ว');
            } else {
                console.log('ℹ️ ใช้รหัสผ่านเริ่มต้น: 123');
            }
        } catch (e) {
            console.warn('⚠️ ไม่สามารถโหลดรหัสผ่านจาก localStorage ได้');
        }
    }
    
    /**
     * ตั้งค่าสิทธิ์เข้าถึง (สำหรับ development)
     */
    setAccessForDevelopment() {
        const now = new Date().toISOString();
        sessionStorage.setItem('kitchenAccess', 'granted');
        sessionStorage.setItem('accessTime', now);
        localStorage.setItem('kitchenAccess', 'granted');
        localStorage.setItem('accessTime', now);
        console.log('⚡ ตั้งค่าสิทธิ์สำหรับ development สำเร็จ');
        return true;
    }
}

export default AuthModuleKitchen;