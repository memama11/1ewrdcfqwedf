/**
 * บริการจัดการ Firebase
 * ใช้สำหรับติดต่อกับ Firestore และบริการอื่นๆ ของ Firebase
 */

import { db, storage } from './firebase-config.js';
import { 
  collection, 
  query, 
  where, 
  orderBy, 
  getDocs, 
  getDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  onSnapshot,
  serverTimestamp,
  setDoc,
  writeBatch
} from "https://www.gstatic.com/firebasejs/9.22.2/firebase-firestore.js";

import {
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject,
  listAll
} from "https://www.gstatic.com/firebasejs/9.22.2/firebase-storage.js";

class FirebaseService {
  constructor() {
    this.currentShop = 'ป้าเปิ้ลสุดสวย';
    this.menuItemsCache = new Map(); // Cache สำหรับเมนู
  }

  /**
   * อัปโหลดรูปภาพไปยัง Firebase Storage
   * @param {File} imageFile - ไฟล์รูปภาพ
   * @param {string} folder - โฟลเดอร์ปลายทาง (products, shops, etc.)
   * @param {string} fileName - ชื่อไฟล์ (ถ้าไม่ระบุจะใช้ชื่อสุ่ม)
   * @returns {Promise<string>} Download URL ของรูปภาพ
   */
  async uploadImage(imageFile, folder = 'products', fileName = null) {
    try {
      // Validation: ตรวจสอบประเภทไฟล์
      const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
      if (!validTypes.includes(imageFile.type)) {
        throw new Error('ไฟล์รูปภาพต้องเป็นประเภท JPG, PNG, GIF หรือ WebP เท่านั้น');
      }

      // Validation: ตรวจสอบขนาดไฟล์ (max 5MB)
      const maxSize = 5 * 1024 * 1024; // 5MB
      if (imageFile.size > maxSize) {
        throw new Error('ขนาดไฟล์ต้องไม่เกิน 5MB');
      }

      // สร้างชื่อไฟล์ที่ไม่ซ้ำ
      const fileExtension = imageFile.name.split('.').pop();
      const timestamp = Date.now();
      const randomString = Math.random().toString(36).substring(2, 15);
      const finalFileName = fileName || `${timestamp}_${randomString}.${fileExtension}`;
      
      // สร้าง reference ไปยัง storage
      const storageRef = ref(storage, `${folder}/${this.currentShop}/${finalFileName}`);
      
      console.log(`📤 กำลังอัปโหลดรูปภาพ: ${finalFileName} (${(imageFile.size / 1024).toFixed(2)} KB)`);
      
      // อัปโหลดไฟล์
      const snapshot = await uploadBytes(storageRef, imageFile);
      
      // ดึง download URL
      const downloadURL = await getDownloadURL(snapshot.ref);
      
      console.log(`✅ อัปโหลดรูปภาพสำเร็จ: ${downloadURL}`);
      return downloadURL;
      
    } catch (error) {
      console.error('❌ เกิดข้อผิดพลาดในการอัปโหลดรูปภาพ:', error);
      throw error;
    }
  }

  /**
   * ลบรูปภาพจาก Firebase Storage
   * @param {string} imageUrl - URL ของรูปภาพที่ต้องการลบ
   * @returns {Promise<boolean>} สำเร็จหรือไม่
   */
  async deleteImage(imageUrl) {
    try {
      // แปลง URL เป็น storage reference
      if (!imageUrl || !imageUrl.includes('firebasestorage.googleapis.com')) {
        console.warn('⚠️ ไม่ใช่ Firebase Storage URL, ข้ามการลบ');
        return false;
      }

      // ดึง path จาก URL
      const baseUrl = 'https://firebasestorage.googleapis.com/v0/b/';
      const projectId = 'mpro-c75a0';
      
      if (imageUrl.startsWith(baseUrl)) {
        const pathStart = imageUrl.indexOf(`/${projectId}.appspot.com/o/`) + `/${projectId}.appspot.com/o/`.length;
        const pathEnd = imageUrl.indexOf('?', pathStart);
        const encodedPath = imageUrl.substring(pathStart, pathEnd);
        const filePath = decodeURIComponent(encodedPath);
        
        const storageRef = ref(storage, filePath);
        await deleteObject(storageRef);
        
        console.log(`🗑️ ลบรูปภาพสำเร็จ: ${filePath}`);
        return true;
      }
      
      return false;
      
    } catch (error) {
      console.error('❌ เกิดข้อผิดพลาดในการลบรูปภาพ:', error);
      // ไม่ต้อง throw error เพราะอาจจะไม่ต้องการให้ล้มเหลวทั้ง operation
      return false;
    }
  }

  /**
   * ดึง URL ของรูปภาพ placeholder
   * @returns {string} URL ของ placeholder
   */
  getPlaceholderImage() {
    return 'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?ixlib=rb-1.2.1&auto=format&fit=crop&w=600&q=80';
  }

  /**
   * ตรวจสอบว่าเป็น URL ของ Firebase Storage หรือไม่
   * @param {string} url - URL ที่ต้องการตรวจสอบ
   * @returns {boolean} เป็น Firebase Storage URL หรือไม่
   */
  isFirebaseStorageUrl(url) {
    return url && url.includes('firebasestorage.googleapis.com');
  }

  /**
   * ดึงรูปภาพทั้งหมดจากโฟลเดอร์ของร้าน
   * @param {string} folder - โฟลเดอร์ (products, shops, etc.)
   * @returns {Promise<Array>} รายการรูปภาพ
   */
  async listShopImages(folder = 'products') {
    try {
      const listRef = ref(storage, `${folder}/${this.currentShop}`);
      const result = await listAll(listRef);
      
      const images = await Promise.all(
        result.items.map(async (itemRef) => {
          const url = await getDownloadURL(itemRef);
          return {
            name: itemRef.name,
            url: url,
            fullPath: itemRef.fullPath
          };
        })
      );
      
      return images;
      
    } catch (error) {
      console.error('❌ เกิดข้อผิดพลาดในการดึงรายการรูปภาพ:', error);
      return [];
    }
  }

  /**
   * อัปโหลดรูปภาพสินค้า
   * @param {File} imageFile - ไฟล์รูปภาพ
   * @param {string} productId - ID สินค้า (ใช้สำหรับตั้งชื่อไฟล์)
   * @returns {Promise<string>} Download URL
   */
  async uploadProductImage(imageFile, productId) {
    const fileName = productId ? `product_${productId}.${imageFile.name.split('.').pop()}` : null;
    return this.uploadImage(imageFile, 'products', fileName);
  }

  /**
   * อัปโหลดรูปภาพร้านค้า
   * @param {File} imageFile - ไฟล์รูปภาพ
   * @returns {Promise<string>} Download URL
   */
  async uploadShopImage(imageFile) {
    return this.uploadImage(imageFile, 'shops', `shop_${this.currentShop}.${imageFile.name.split('.').pop()}`);
  }

  /**
   * ดึงข้อมูลร้านค้าทั้งหมดจาก Firestore
   * @returns {Promise<Array>} อาร์เรย์ของข้อมูลร้านค้า
   */
  async getShops() {
    try {
      console.log('📡 กำลังโหลดข้อมูลร้านค้า...');
      const shopsRef = collection(db, 'shops');
      const q = query(
        shopsRef,
        where('isActive', '==', true),
        orderBy('name')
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
      throw error;
    }
  }

  /**
   * ดึงเมนูตามหมวดหมู่และร้าน
   * @param {string} category - หมวดหมู่ (all, food, noodle, etc.)
   * @param {string} shop - ชื่อร้าน
   * @returns {Promise<Array>} อาร์เรย์ของเมนู
   */
  async getMenuItemsByCategory(category, shop) {
    try {
      const cacheKey = `${shop}_${category}`;
      
      // ตรวจสอบ cache
      if (this.menuItemsCache.has(cacheKey)) {
        console.log('📦 ใช้ข้อมูลเมนูจาก cache');
        return this.menuItemsCache.get(cacheKey);
      }
      
      console.log(`📡 กำลังโหลดเมนูสำหรับร้าน: ${shop}, หมวดหมู่: ${category}`);
      
      const menuItemsRef = collection(db, 'menuItems');
      let q;
      
      if (category === 'all') {
        q = query(
          menuItemsRef,
          where('shop', '==', shop),
          where('available', '==', true),
          orderBy('name')
        );
      } else {
        q = query(
          menuItemsRef,
          where('shop', '==', shop),
          where('category', '==', category),
          where('available', '==', true),
          orderBy('name')
        );
      }
      
      const snapshot = await getDocs(q);
      
      const items = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      // บันทึกลง cache
      this.menuItemsCache.set(cacheKey, items);
      
      console.log(`✅ โหลดเมนูสำเร็จ: ${items.length} รายการ`);
      return items;
      
    } catch (error) {
      console.error('❌ เกิดข้อผิดพลาดในการโหลดเมนู:', error);
      throw error;
    }
  }

  /**
   * ดึงสินค้าทั้งหมดของร้าน
   * @param {string} shop - ชื่อร้าน
   * @returns {Promise<Array>} อาร์เรย์ของสินค้า
   */
  async getProductsByShop(shop) {
    try {
      console.log(`📡 กำลังโหลดสินค้าสำหรับร้าน: ${shop}`);
      
      const productsRef = collection(db, 'products');
      const q = query(
        productsRef,
        where('shop', '==', shop),
        orderBy('createdAt', 'desc')
      );
      
      const snapshot = await getDocs(q);
      
      const products = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      console.log(`✅ โหลดสินค้าสำเร็จ: ${products.length} รายการ`);
      return products;
      
    } catch (error) {
      console.error('❌ เกิดข้อผิดพลาดในการโหลดสินค้า:', error);
      throw error;
    }
  }

  /**
   * เพิ่มสินค้าใหม่
   * @param {Object} productData - ข้อมูลสินค้า
   * @returns {Promise<string>} ID สินค้าที่เพิ่ม
   */
  async addProduct(productData) {
    try {
      console.log('📝 กำลังเพิ่มสินค้าใหม่...');
      
      const productsRef = collection(db, 'products');
      const newProduct = {
        ...productData,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };
      
      const docRef = await addDoc(productsRef, newProduct);
      console.log(`✅ เพิ่มสินค้าสำเร็จ: ${docRef.id}`);
      
      // เคลียร์ cache เมนูที่เกี่ยวข้อง
      this.clearMenuCache();
      
      return docRef.id;
      
    } catch (error) {
      console.error('❌ เกิดข้อผิดพลาดในการเพิ่มสินค้า:', error);
      throw error;
    }
  }

  /**
   * อัปเดตข้อมูลสินค้า
   * @param {string} productId - ID สินค้า
   * @param {Object} updates - ข้อมูลที่ต้องการอัปเดต
   * @returns {Promise<boolean>} สำเร็จหรือไม่
   */
  async updateProduct(productId, updates) {
    try {
      console.log(`📝 กำลังอัปเดตสินค้า: ${productId}`);
      
      const productRef = doc(db, 'products', productId);
      await updateDoc(productRef, {
        ...updates,
        updatedAt: serverTimestamp()
      });
      
      console.log(`✅ อัปเดตสินค้าสำเร็จ: ${productId}`);
      
      // เคลียร์ cache เมนูที่เกี่ยวข้อง
      this.clearMenuCache();
      
      return true;
      
    } catch (error) {
      console.error('❌ เกิดข้อผิดพลาดในการอัปเดตสินค้า:', error);
      throw error;
    }
  }

  /**
   * ลบสินค้า (พร้อมลบรูปภาพถ้ามี)
   * @param {string} productId - ID สินค้า
   * @param {string} imageUrl - URL ของรูปภาพสินค้า (ถ้ามี)
   * @returns {Promise<boolean>} สำเร็จหรือไม่
   */
  async deleteProduct(productId, imageUrl = null) {
    try {
      console.log(`🗑️ กำลังลบสินค้า: ${productId}`);
      
      // ลบรูปภาพจาก Storage ก่อน (ถ้ามี)
      if (imageUrl && this.isFirebaseStorageUrl(imageUrl)) {
        await this.deleteImage(imageUrl);
      }
      
      // ลบข้อมูลสินค้าจาก Firestore
      const productRef = doc(db, 'products', productId);
      await deleteDoc(productRef);
      
      console.log(`✅ ลบสินค้าสำเร็จ: ${productId}`);
      
      // เคลียร์ cache เมนูที่เกี่ยวข้อง
      this.clearMenuCache();
      
      return true;
      
    } catch (error) {
      console.error('❌ เกิดข้อผิดพลาดในการลบสินค้า:', error);
      throw error;
    }
  }

  /**
   * นำเข้าสินค้าจาก JSON
   * @param {Object} jsonData - ข้อมูล JSON
   * @param {Object} options - ตัวเลือกการนำเข้า
   * @returns {Promise<Object>} ผลลัพธ์การนำเข้า
   */
  async importProductsFromJSON(jsonData, options = {}) {
    try {
      console.log('📥 กำลังนำเข้าสินค้าจาก JSON...');
      
      // Validation
      if (!jsonData || typeof jsonData !== 'object') {
        throw new Error('ข้อมูล JSON ไม่ถูกต้อง');
      }
      
      // ตรวจสอบรูปแบบ JSON
      if (!jsonData.categories || !Array.isArray(jsonData.categories)) {
        throw new Error('รูปแบบ JSON ไม่ถูกต้อง: ต้องมีฟิลด์ categories ที่เป็น array');
      }
      
      const {
        overwriteExisting = false,
        skipDuplicates = true,
        batchSize = 500
      } = options;
      
      let totalImported = 0;
      let totalSkipped = 0;
      let totalErrors = 0;
      
      // ดึงสินค้าที่มีอยู่เพื่อตรวจสอบซ้ำ
      let existingProducts = [];
      if (skipDuplicates) {
        existingProducts = await this.getProductsByShop(this.currentShop);
      }
      
      // สร้าง map สำหรับตรวจสอบชื่อสินค้าที่ซ้ำ
      const existingProductNames = new Set(
        existingProducts.map(p => p.name.toLowerCase().trim())
      );
      
      // Process each category
      for (const category of jsonData.categories) {
        if (!category.items || !Array.isArray(category.items)) {
          console.warn(`⚠️ หมวดหมู่ ${category.name} ไม่มี items หรือ items ไม่ใช่ array, ข้าม`);
          continue;
        }
        
        console.log(`📦 กำลังนำเข้าหมวดหมู่: ${category.name} (${category.items.length} รายการ)`);
        
        // Process items in batches
        for (let i = 0; i < category.items.length; i += batchSize) {
          const batch = writeBatch(db);
          const batchItems = category.items.slice(i, i + batchSize);
          
          let batchCount = 0;
          
          for (const item of batchItems) {
            try {
              // Validation for each item
              if (!item.name || !item.name.trim()) {
                console.warn(`⚠️ รายการที่ ${i + batchCount + 1}: ไม่มีชื่อ, ข้าม`);
                totalSkipped++;
                continue;
              }
              
              if (!item.price || item.price <= 0) {
                console.warn(`⚠️ รายการ "${item.name}": ราคาไม่ถูกต้อง, ข้าม`);
                totalSkipped++;
                continue;
              }
              
              // Check for duplicates
              const itemName = item.name.toLowerCase().trim();
              if (skipDuplicates && existingProductNames.has(itemName)) {
                console.log(`⏭️ ข้ามรายการซ้ำ: ${item.name}`);
                totalSkipped++;
                continue;
              }
              
              // Prepare product data
              const productData = {
                name: item.name.trim(),
                description: item.description || '',
                price: parseFloat(item.price),
                category: category.id || 'food',
                available: item.available !== undefined ? item.available : true,
                imageUrl: item.imageUrl || this.getPlaceholderImage(),
                shop: this.currentShop,
                importedFromJson: true,
                jsonSource: jsonData.description || 'Unknown source',
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
              };
              
              // Add to batch
              const docRef = doc(collection(db, 'products'));
              batch.set(docRef, productData);
              
              // Add to existing names to prevent duplicates in same batch
              existingProductNames.add(itemName);
              batchCount++;
              
            } catch (itemError) {
              console.error(`❌ ข้อผิดพลาดในรายการ "${item.name}":`, itemError);
              totalErrors++;
            }
          }
          
          // Commit batch if there are items
          if (batchCount > 0) {
            await batch.commit();
            totalImported += batchCount;
            console.log(`✅ นำเข้า batch สำเร็จ: ${batchCount} รายการ`);
            
            // Add delay to avoid rate limiting (optional)
            if (options.delayBetweenBatches) {
              await new Promise(resolve => setTimeout(resolve, options.delayBetweenBatches));
            }
          }
        }
      }
      
      // Clear cache
      this.clearMenuCache();
      
      console.log(`🎉 นำเข้าสินค้าจาก JSON เสร็จสิ้น!`);
      console.log(`📊 สรุปผล: นำเข้า ${totalImported} รายการ, ข้าม ${totalSkipped} รายการ, ข้อผิดพลาด ${totalErrors} รายการ`);
      
      return {
        success: true,
        imported: totalImported,
        skipped: totalSkipped,
        errors: totalErrors,
        message: `นำเข้าสินค้าสำเร็จ ${totalImported} รายการ`
      };
      
    } catch (error) {
      console.error('❌ เกิดข้อผิดพลาดในการนำเข้าจาก JSON:', error);
      throw error;
    }
  }

  /**
   * สร้างเมนูเริ่มต้นจาก JSON template
   * @param {string} templateName - ชื่อ template
   * @returns {Promise<Object>} ผลลัพธ์การสร้างเมนู
   */
  async createDefaultMenuFromTemplate(templateName = 'thai') {
    try {
      console.log(`📝 กำลังสร้างเมนูเริ่มต้นจาก template: ${templateName}`);
      
      let jsonData;
      
      // ใช้ template ตามชื่อ
      switch (templateName) {
        case 'thai':
          jsonData = {
            shop: this.currentShop,
            description: 'เมนูอาหารไทยมาตรฐาน',
            categories: [
              {
                id: 'food',
                name: 'อาหารจานหลัก',
                items: [
                  { name: 'ข้าวผัด', description: 'ข้าวผัดสูตรบ้านเรา', price: 45 },
                  { name: 'ข้าวกระเพราไก่', description: 'กระเพราไก่ไข่ดาว', price: 50 },
                  { name: 'ข้าวผัดปู', description: 'ข้าวผัดเนื้อปูแท้', price: 70 }
                ]
              },
              {
                id: 'noodle',
                name: 'ก๋วยเตี๋ยว',
                items: [
                  { name: 'ก๋วยเตี๋ยวน้ำใส', description: 'เส้นเล็กน้ำใส', price: 40 },
                  { name: 'ก๋วยเตี๋ยวต้มยำ', description: 'ต้มยำรสเด็ด', price: 45 }
                ]
              },
              {
                id: 'drink',
                name: 'เครื่องดื่ม',
                items: [
                  { name: 'น้ำเปล่า', description: 'น้ำดื่ม', price: 10 },
                  { name: 'น้ำอัดลม', description: 'โค้ก/เป๊ปซี่', price: 20 }
                ]
              }
            ]
          };
          break;
          
        case 'fastfood':
          jsonData = {
            shop: this.currentShop,
            description: 'เมนูฟาสต์ฟู้ด',
            categories: [
              {
                id: 'food',
                name: 'เบอร์เกอร์',
                items: [
                  { name: 'เบอร์เกอร์ชีส', description: 'เบอร์เกอร์ชีสชิ้นหนา', price: 79 },
                  { name: 'ชีสเบอร์เกอร์', description: 'ชีสเบอร์เกอร์ Double', price: 99 }
                ]
              },
              {
                id: 'drink',
                name: 'เครื่องดื่ม',
                items: [
                  { name: 'น้ำอัดลม', description: 'แก้วใหญ่', price: 25 },
                  { name: 'ชาเย็น', description: 'ชาไทยเย็นๆ', price: 30 }
                ]
              }
            ]
          };
          break;
          
        default:
          throw new Error(`Template "${templateName}" ไม่พบ`);
      }
      
      return await this.importProductsFromJSON(jsonData, {
        skipDuplicates: true,
        batchSize: 50
      });
      
    } catch (error) {
      console.error('❌ เกิดข้อผิดพลาดในการสร้างเมนูจาก template:', error);
      throw error;
    }
  }

  /**
   * ส่งออกสินค้าทั้งหมดเป็น JSON
   * @returns {Promise<Object>} ข้อมูล JSON
   */
  async exportProductsToJSON() {
    try {
      console.log('📤 กำลังส่งออกสินค้าเป็น JSON...');
      
      const products = await this.getProductsByShop(this.currentShop);
      
      // จัดกลุ่มตามหมวดหมู่
      const categories = {};
      
      products.forEach(product => {
        const categoryId = product.category || 'other';
        
        if (!categories[categoryId]) {
          categories[categoryId] = {
            id: categoryId,
            name: this.getCategoryName(product.category) || categoryId,
            items: []
          };
        }
        
        categories[categoryId].items.push({
          name: product.name,
          description: product.description || '',
          price: product.price,
          available: product.available,
          imageUrl: product.imageUrl || ''
        });
      });
      
      const jsonData = {
        shop: this.currentShop,
        description: `เมนูจากร้าน ${this.currentShop}`,
        exportedAt: new Date().toISOString(),
        totalProducts: products.length,
        categories: Object.values(categories)
      };
      
      console.log(`✅ ส่งออกสินค้าสำเร็จ: ${products.length} รายการ`);
      
      return jsonData;
      
    } catch (error) {
      console.error('❌ เกิดข้อผิดพลาดในการส่งออกสินค้า:', error);
      throw error;
    }
  }

  /**
   * ดึงชื่อหมวดหมู่จาก ID
   * @param {string} categoryId - ID หมวดหมู่
   * @returns {string} ชื่อหมวดหมู่
   */
  getCategoryName(categoryId) {
    const categories = {
      'food': 'อาหารจานหลัก',
      'appetizer': 'อาหารว่าง',
      'dessert': 'ของหวาน',
      'drink': 'เครื่องดื่ม',
      'noodle': 'ก๋วยเตี๋ยว',
      'isan': 'อาหารอีสาน',
      'other': 'อื่นๆ'
    };
    
    return categories[categoryId] || categoryId;
  }

  /**
   * ดึงคำสั่งซื้อของร้านตามสถานะ
   * @param {string} shop - ชื่อร้าน
   * @param {string} status - สถานะ (pending, preparing, completed, all)
   * @returns {Promise<Array>} อาร์เรย์ของคำสั่งซื้อ
   */
  async getOrdersByShop(shop, status = 'all') {
    try {
      console.log(`📡 กำลังโหลดคำสั่งซื้อสำหรับร้าน: ${shop}, สถานะ: ${status}`);
      
      const ordersRef = collection(db, 'orders');
      let q;
      
      if (status === 'all') {
        q = query(
          ordersRef,
          where('shop', '==', shop),
          orderBy('createdAt', 'desc')
        );
      } else {
        q = query(
          ordersRef,
          where('shop', '==', shop),
          where('status', '==', status),
          orderBy('createdAt', 'desc')
        );
      }
      
      const snapshot = await getDocs(q);
      
      const orders = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      console.log(`✅ โหลดคำสั่งซื้อสำเร็จ: ${orders.length} รายการ`);
      return orders;
      
    } catch (error) {
      console.error('❌ เกิดข้อผิดพลาดในการโหลดคำสั่งซื้อ:', error);
      throw error;
    }
  }

  /**
   * อัปเดตสถานะคำสั่งซื้อ
   * @param {string} orderId - ID คำสั่งซื้อ
   * @param {string} status - สถานะใหม่
   * @returns {Promise<boolean>} สำเร็จหรือไม่
   */
  async updateOrderStatus(orderId, status) {
    try {
      console.log(`📝 กำลังอัปเดตสถานะคำสั่งซื้อ: ${orderId} → ${status}`);
      
      const orderRef = doc(db, 'orders', orderId);
      await updateDoc(orderRef, {
        status: status,
        updatedAt: serverTimestamp()
      });
      
      console.log(`✅ อัปเดตสถานะคำสั่งซื้อสำเร็จ: ${orderId}`);
      return true;
      
    } catch (error) {
      console.error('❌ เกิดข้อผิดพลาดในการอัปเดตสถานะคำสั่งซื้อ:', error);
      throw error;
    }
  }

  /**
   * สร้างคำสั่งซื้อใหม่
   * @param {Object} orderData - ข้อมูลคำสั่งซื้อ
   * @param {string} shop - ชื่อร้าน
   * @returns {Promise<Object>} ผลลัพธ์การสร้างคำสั่งซื้อ
   */
  async createOrder(orderData, shop) {
    try {
      console.log('🛒 กำลังสร้างคำสั่งซื้อใหม่...');
      
      const orderWithMetadata = {
        ...orderData,
        shop: shop,
        status: 'pending_payment',
        orderNumber: this.generateOrderNumber(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      const ordersRef = collection(db, 'orders');
      const docRef = await addDoc(ordersRef, orderWithMetadata);
      
      const paymentId = `PAY${Date.now()}${Math.floor(Math.random() * 1000)}`;
      
      const paymentData = {
        orderId: docRef.id,
        orderNumber: orderWithMetadata.orderNumber,
        amount: orderData.total,
        shop: shop,
        status: 'pending',
        createdAt: serverTimestamp(),
        expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString() // 30 นาที
      };

      const paymentsRef = doc(db, 'payments', paymentId);
      await setDoc(paymentsRef, paymentData);

      console.log(`✅ สร้างคำสั่งซื้อสำเร็จ! รหัส: ${orderWithMetadata.orderNumber}`);
      
      return {
        success: true,
        orderId: docRef.id,
        paymentId: paymentId,
        orderNumber: orderWithMetadata.orderNumber,
        total: orderData.total
      };
      
    } catch (error) {
      console.error('❌ เกิดข้อผิดพลาดในการสร้างคำสั่งซื้อ:', error);
      throw error;
    }
  }

  /**
   * ดึงข้อมูลการชำระเงิน
   * @param {string} paymentId - ID การชำระเงิน
   * @returns {Promise<Object|null>} ข้อมูลการชำระเงิน
   */
  async getPayment(paymentId) {
    try {
      const paymentRef = doc(db, 'payments', paymentId);
      const docSnap = await getDoc(paymentRef);
      
      if (docSnap.exists()) {
        return { id: docSnap.id, ...docSnap.data() };
      }
      return null;
      
    } catch (error) {
      console.error('❌ เกิดข้อผิดพลาดในการดึงข้อมูลการชำระเงิน:', error);
      return null;
    }
  }

  /**
   * ฟังการเปลี่ยนแปลงสินค้าแบบ real-time
   * @param {Function} callback - ฟังก์ชันที่เรียกเมื่อมีเปลี่ยนแปลง
   * @param {string} shop - ชื่อร้าน
   * @returns {Function} ฟังก์ชันยกเลิกการฟัง
   */
  listenToProductChanges(callback, shop) {
    console.log(`👂 กำลังฟังการเปลี่ยนแปลงสินค้าสำหรับร้าน: ${shop}`);
    
    const productsRef = collection(db, 'products');
    const q = query(
      productsRef,
      where('shop', '==', shop),
      orderBy('createdAt', 'desc')
    );
    
    return onSnapshot(q, (snapshot) => {
      const products = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      console.log(`🔄 อัพเดทข้อมูลสินค้า: ${products.length} รายการ`);
      callback(products);
      
    }, (error) => {
      console.error('❌ เกิดข้อผิดพลาดในการฟังการเปลี่ยนแปลงสินค้า:', error);
      callback([]);
    });
  }

  /**
   * ฟังการเปลี่ยนแปลงเมนูแบบ real-time
   * @param {Function} callback - ฟังก์ชันที่เรียกเมื่อมีเปลี่ยนแปลง
   * @param {string} shop - ชื่อร้าน
   * @returns {Function} ฟังก์ชันยกเลิกการฟัง
   */
  listenToMenuChanges(callback, shop) {
    console.log(`👂 กำลังฟังการเปลี่ยนแปลงเมนูสำหรับร้าน: ${shop}`);
    
    const menuItemsRef = collection(db, 'menuItems');
    const q = query(
      menuItemsRef,
      where('shop', '==', shop),
      where('available', '==', true),
      orderBy('name')
    );
    
    return onSnapshot(q, (snapshot) => {
      const items = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      // อัพเดต cache
      const cacheKey = `${shop}_all`;
      this.menuItemsCache.set(cacheKey, items);
      
      console.log(`🔄 อัพเดทข้อมูลเมนู: ${items.length} รายการ`);
      callback(items);
      
    }, (error) => {
      console.error('❌ เกิดข้อผิดพลาดในการฟังการเปลี่ยนแปลงเมนู:', error);
      callback([]);
    });
  }

  /**
   * ฟังการเปลี่ยนแปลงคำสั่งซื้อแบบ real-time
   * @param {Function} callback - ฟังก์ชันที่เรียกเมื่อมีเปลี่ยนแปลง
   * @param {string} shop - ชื่อร้าน
   * @param {string} status - สถานะ (all, pending, preparing, completed)
   * @returns {Function} ฟังก์ชันยกเลิกการฟัง
   */
  listenToOrderChanges(callback, shop, status = 'all') {
    console.log(`👂 กำลังฟังการเปลี่ยนแปลงคำสั่งซื้อสำหรับร้าน: ${shop}, สถานะ: ${status}`);
    
    const ordersRef = collection(db, 'orders');
    let q;
    
    if (status === 'all') {
      q = query(
        ordersRef,
        where('shop', '==', shop),
        orderBy('createdAt', 'desc')
      );
    } else {
      q = query(
        ordersRef,
        where('shop', '==', shop),
        where('status', '==', status),
        orderBy('createdAt', 'desc')
      );
    }
    
    return onSnapshot(q, (snapshot) => {
      const orders = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }));
      
      console.log(`🔄 อัพเดทข้อมูลคำสั่งซื้อ: ${orders.length} รายการ`);
      callback(orders);
      
    }, (error) => {
      console.error('❌ เกิดข้อผิดพลาดในการฟังการเปลี่ยนแปลงคำสั่งซื้อ:', error);
      callback([]);
    });
  }

  /**
   * ฟังสถานะการชำระเงินแบบ real-time
   * @param {string} paymentId - ID การชำระเงิน
   * @param {Function} callback - ฟังก์ชันที่เรียกเมื่อมีเปลี่ยนแปลง
   * @returns {Function} ฟังก์ชันยกเลิกการฟัง
   */
  listenToPaymentStatus(paymentId, callback) {
    console.log(`👂 กำลังฟังสถานะการชำระเงิน: ${paymentId}`);
    
    const paymentRef = doc(db, 'payments', paymentId);
    
    return onSnapshot(paymentRef, (doc) => {
      if (doc.exists()) {
        callback({ id: doc.id, ...doc.data() });
      } else {
        callback(null);
      }
    }, (error) => {
      console.error('❌ เกิดข้อผิดพลาดในการฟังสถานะการชำระเงิน:', error);
      callback(null);
    });
  }

  /**
   * อัปเดตสถานะการชำระเงิน
   * @param {string} paymentId - ID การชำระเงิน
   * @param {string} status - สถานะใหม่
   * @returns {Promise<boolean>} สำเร็จหรือไม่
   */
  async updatePaymentStatus(paymentId, status) {
    try {
      const paymentRef = doc(db, 'payments', paymentId);
      await updateDoc(paymentRef, {
        status: status,
        updatedAt: serverTimestamp()
      });
      
      console.log(`✅ อัปเดตสถานะการชำระเงิน ${paymentId} เป็น ${status}`);
      return true;
      
    } catch (error) {
      console.error('❌ เกิดข้อผิดพลาดในการอัปเดตสถานะการชำระเงิน:', error);
      return false;
    }
  }

  /**
   * ตั้งค่าร้านปัจจุบัน
   * @param {string} shopName - ชื่อร้าน
   */
  setCurrentShop(shopName) {
    this.currentShop = shopName;
    console.log(`🏪 ตั้งค่าร้านปัจจุบันเป็น: ${shopName}`);
    
    // เคลียร์ cache เมนูเมื่อเปลี่ยนร้าน
    this.clearMenuCache();
  }

  /**
   * เคลียร์ cache เมนู
   */
  clearMenuCache() {
    this.menuItemsCache.clear();
    console.log('🧹 เคลียร์ cache เมนูเรียบร้อย');
  }

  /**
   * สร้างหมายเลขคำสั่งซื้อ
   * @returns {string} หมายเลขคำสั่งซื้อ
   */
  generateOrderNumber() {
    const now = new Date();
    const dateStr = now.getFullYear().toString().substr(-2) + 
                  (now.getMonth() + 1).toString().padStart(2, '0') + 
                  now.getDate().toString().padStart(2, '0');
    const timeStr = now.getHours().toString().padStart(2, '0') + 
                   now.getMinutes().toString().padStart(2, '0');
    const randomNum = Math.floor(Math.random() * 100).toString().padStart(2, '0');
    
    return `ORD${dateStr}${timeStr}${randomNum}`;
  }

  /**
   * ฟังก์ชันช่วยสำหรับสร้าง QR Code URL
   * @param {string} paymentId - ID การชำระเงิน
   * @param {number} amount - จำนวนเงิน
   * @returns {string} URL QR Code
   */
  generateQRCodeUrl(paymentId, amount) {
    const data = JSON.stringify({
      type: 'payment',
      id: paymentId,
      amount: amount,
      timestamp: new Date().toISOString(),
      shop: this.currentShop
    });
    
    const encodedData = encodeURIComponent(data);
    return `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodedData}&format=png&margin=10&color=0-0-0&bgcolor=255-255-255`;
  }
}

// สร้าง instance เดียวของ FirebaseService
const firebaseService = new FirebaseService();

export default firebaseService;