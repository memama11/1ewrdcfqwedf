/**
 * ไฟล์ตั้งค่า Appwrite สำหรับระบบ Storage
 * แทนที่ Firebase Storage
 * ใช้ Appwrite Web SDK จาก CDN
 */

// ตรวจสอบว่า Appwrite SDK โหลดแล้วหรือยัง
if (typeof window === 'undefined') {
    throw new Error('Appwrite SDK can only be used in browser environment');
}

// รอให้ Appwrite SDK พร้อมใช้งาน
let Appwrite = null;

// Appwrite Configuration
const APPWRITE_CONFIG = {
    endpoint: 'https://sgp.cloud.appwrite.io/v1',
    projectId: '697630a3001d44fedb75',
    bucketId: '69763497002db7c8f04f',
    apiKey: 'standard_58ea688c6d0bbc9612eae38817f3472528d8ded25189f73f6cf2528d5e0715c0c444a043c275473024f75ef6ee7c4ada944faebf2db468f579b4a3bdeae3c44cfdb5f97f04d5ec2b917390570b089c61178900bfc4ca9af048c1cc41d07a713f3594c2ebb20c861cf5ce37f7ccf8cf70c00af0edc3315f66a078ef718d139db3'
};

// ฟังก์ชันสำหรับโหลด Appwrite SDK
async function loadAppwriteSDK() {
    if (window.Appwrite) {
        Appwrite = window.Appwrite;
        return true;
    }
    
    // ถ้ายังไม่มี SDK ใน window ให้โหลดจาก CDN
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/appwrite@13.0.0/dist/iife/sdk.min.js';
        script.integrity = 'sha384-...'; // อัปเดต integrity hash ถ้าต้องการ
        script.crossOrigin = 'anonymous';
        script.onload = () => {
            if (window.Appwrite) {
                Appwrite = window.Appwrite;
                console.log('✅ Appwrite SDK loaded successfully');
                resolve(true);
            } else {
                reject(new Error('Failed to load Appwrite SDK'));
            }
        };
        script.onerror = () => reject(new Error('Failed to load Appwrite SDK'));
        document.head.appendChild(script);
    });
}

// Initialize Appwrite Client
function createClient() {
    if (!Appwrite) {
        throw new Error('Appwrite SDK not loaded. Call loadAppwriteSDK() first.');
    }
    
    const client = new Appwrite.Client()
        .setEndpoint(APPWRITE_CONFIG.endpoint)
        .setProject(APPWRITE_CONFIG.projectId);
    
    return client;
}

// Initialize Storage
function createStorage(client) {
    if (!Appwrite) {
        throw new Error('Appwrite SDK not loaded. Call loadAppwriteSDK() first.');
    }
    
    return new Appwrite.Storage(client);
}

// ฟังก์ชันสำหรับตั้งค่า API Key สำหรับ operations ที่ต้องการสิทธิ์
function setApiKey(client) {
    if (APPWRITE_CONFIG.apiKey) {
        client.setKey(APPWRITE_CONFIG.apiKey);
    }
}

// Export services และฟังก์ชันช่วยเหลือ
export { 
    APPWRITE_CONFIG, 
    loadAppwriteSDK,
    createClient,
    createStorage,
    setApiKey 
};