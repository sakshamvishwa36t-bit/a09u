'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { BUSINESS, CATEGORIES } from '@/lib/constants';

export default function AdminDashboard() {
  const router = useRouter();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [products, setProducts] = useState([]);
  
  // Modal states
  const [showFormModal, setShowFormModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [currentProduct, setCurrentProduct] = useState(null); // null for new, product object for edit
  const [deleteProductId, setDeleteProductId] = useState(null);

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    category: CATEGORIES[0].shortName,
    price: '',
    description: '',
    is_featured: false,
    image_url: '',
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');

  // Toast message state
  const [toast, setToast] = useState(null);

  useEffect(() => {
    // Check session
    async function checkAuth() {
      const { data: { session: activeSession } } = await supabase.auth.getSession();
      if (!activeSession) {
        router.push('/admin');
      } else {
        setSession(activeSession);
        fetchProducts();
      }
    }
    checkAuth();
  }, [router]);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  async function fetchProducts() {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setProducts(data || []);
    } catch (err) {
      console.error('Error fetching products:', err.message);
      showToast('Failed to load products from database', 'error');
    } finally {
      setLoading(false);
    }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/admin');
  };

  const openAddModal = () => {
    setCurrentProduct(null);
    setFormData({
      name: '',
      category: CATEGORIES[0].shortName,
      price: '',
      description: '',
      is_featured: false,
      image_url: '',
    });
    setImageFile(null);
    setImagePreview('');
    setFormError('');
    setShowFormModal(true);
  };

  const openEditModal = (product) => {
    setCurrentProduct(product);
    setFormData({
      name: product.name,
      category: product.category,
      price: product.price,
      description: product.description || '',
      is_featured: product.is_featured || false,
      image_url: product.image_url || '',
    });
    setImageFile(null);
    setImagePreview(product.image_url || '');
    setFormError('');
    setShowFormModal(true);
  };

  const openDeleteConfirm = (id) => {
    setDeleteProductId(id);
    setShowConfirmModal(true);
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setFormLoading(true);

    try {
      let finalImageUrl = formData.image_url;

      // Handle Image Upload if file is chosen
      if (imageFile) {
        const fileExt = imageFile.name.split('.').pop();
        const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;
        const filePath = `products/${fileName}`;

        // Upload to bucket
        const { error: uploadError, data: uploadData } = await supabase.storage
          .from('product-images')
          .upload(filePath, imageFile, {
            cacheControl: '3600',
            upsert: false
          });

        if (uploadError) {
          throw new Error(`Image upload failed: ${uploadError.message}`);
        }

        // Get public URL
        const { data: { publicUrl } } = supabase.storage
          .from('product-images')
          .getPublicUrl(filePath);

        finalImageUrl = publicUrl;
      }

      const productPayload = {
        name: formData.name,
        category: formData.category,
        price: Number(formData.price),
        description: formData.description,
        is_featured: formData.is_featured,
        image_url: finalImageUrl,
      };

      if (currentProduct) {
        // Edit existing product
        const { error } = await supabase
          .from('products')
          .update(productPayload)
          .eq('id', currentProduct.id);

        if (error) throw error;
        showToast('Product updated successfully!');
      } else {
        // Add new product
        const { error } = await supabase
          .from('products')
          .insert([productPayload]);

        if (error) throw error;
        showToast('Product added successfully!');
      }

      setShowFormModal(false);
      fetchProducts();
    } catch (err) {
      console.error(err);
      setFormError(err.message || 'An error occurred while saving the product.');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteProduct = async () => {
    try {
      const { error } = await supabase
        .from('products')
        .delete()
        .eq('id', deleteProductId);

      if (error) throw error;
      showToast('Product deleted successfully.');
      setShowConfirmModal(false);
      fetchProducts();
    } catch (err) {
      console.error(err);
      showToast('Failed to delete product', 'error');
    }
  };

  if (!session) {
    return (
      <div className="loading-spinner" style={{ minHeight: '100vh' }}>
        <div className="spinner"></div>
      </div>
    );
  }

  // Stats computation
  const totalProducts = products.length;
  const featuredProducts = products.filter(p => p.is_featured).length;

  return (
    <div className="admin-layout animate-fade-in">
      {/* Header */}
      <header className="admin-header">
        <h2>🌸 Allora Admin Dashboard</h2>
        <div className="admin-header-actions">
          <button onClick={openAddModal} className="btn btn-primary btn-sm">
            ➕ Add Product
          </button>
          <button onClick={handleLogout} className="btn btn-secondary btn-sm">
            Logout 🚪
          </button>
        </div>
      </header>

      {/* Stats row */}
      <div className="admin-stats">
        <div className="admin-stat-card">
          <div className="admin-stat-icon">🛍️</div>
          <div className="admin-stat-info">
            <h3>Total Products</h3>
            <div className="value">{totalProducts}</div>
          </div>
        </div>
        <div className="admin-stat-card">
          <div className="admin-stat-icon">✨</div>
          <div className="admin-stat-info">
            <h3>Featured Items</h3>
            <div className="value">{featuredProducts}</div>
          </div>
        </div>
      </div>

      {/* Main Listing */}
      <div className="admin-content">
        <div className="admin-section-header">
          <h3>Your Handmade Catalog</h3>
        </div>

        {loading ? (
          <div className="loading-spinner">
            <div className="spinner"></div>
          </div>
        ) : products.length > 0 ? (
          <div className="admin-products-grid">
            {products.map((prod) => (
              <div key={prod.id} className="admin-product-card">
                <div className="admin-product-image">
                  <img
                    src={prod.image_url || '/images/placeholder-product.png'}
                    alt={prod.name}
                    onError={(e) => { e.target.src = '/images/placeholder-product.png'; }}
                  />
                </div>
                <div className="admin-product-info">
                  <span className="category-tag">{prod.category}</span>
                  <h4>{prod.name}</h4>
                  <div className="price">{BUSINESS.currency}{Number(prod.price).toLocaleString('en-IN')}</div>
                  {prod.is_featured && (
                    <span style={{ fontSize: '0.75rem', color: 'var(--color-primary-dark)', background: 'rgba(212,165,199,0.15)', padding: '2px 8px', borderRadius: '4px', display: 'inline-block', marginBottom: '1rem', fontWeight: 600 }}>
                      ⭐ Featured on Home
                    </span>
                  )}
                  <div className="admin-product-actions">
                    <button onClick={() => openEditModal(prod)} className="btn-edit">
                      Edit ✏️
                    </button>
                    <button onClick={() => openDeleteConfirm(prod.id)} className="btn-delete">
                      Delete 🗑️
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state glass-card">
            <span className="empty-state-icon">🌸</span>
            <h3>No Products in Database Yet</h3>
            <p>Get started by adding your first beautiful creation using the "Add Product" button!</p>
            <button onClick={openAddModal} className="btn btn-primary" style={{ marginTop: '1rem' }}>
              Add Your First Product ➕
            </button>
          </div>
        )}
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className={`toast ${toast.type}`}>
          <span className="toast-icon">{toast.type === 'success' ? '✅' : '❌'}</span>
          <span className="toast-message">{toast.message}</span>
        </div>
      )}

      {/* Form Modal (Add/Edit) */}
      {showFormModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>{currentProduct ? 'Edit Allora Product' : 'Add New Product'}</h3>
              <button className="modal-close" onClick={() => setShowFormModal(false)}>×</button>
            </div>

            {formError && (
              <div className="form-error" style={{ padding: '10px', background: 'rgba(231,76,60,0.1)', borderRadius: '8px', marginBottom: '1rem' }}>
                ⚠️ {formError}
              </div>
            )}

            <form onSubmit={handleFormSubmit}>
              <div className="form-group">
                <label className="form-label" htmlFor="prod-name">Product Name</label>
                <input
                  id="prod-name"
                  type="text"
                  className="form-input"
                  placeholder="e.g. Lavender Satin Scrunchie"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="prod-category">Category</label>
                <select
                  id="prod-category"
                  className="form-select"
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.shortName}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="prod-price">Price (₹)</label>
                <input
                  id="prod-price"
                  type="number"
                  className="form-input"
                  placeholder="e.g. 199"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="prod-desc">Description</label>
                <textarea
                  id="prod-desc"
                  className="form-input form-textarea"
                  placeholder="Tell your customers about the material, customization options, sizes..."
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={4}
                />
              </div>

              <div className="form-group toggle-wrapper">
                <button
                  type="button"
                  className={`toggle ${formData.is_featured ? 'active' : ''}`}
                  onClick={() => setFormData({ ...formData, is_featured: !formData.is_featured })}
                />
                <span className="toggle-label">Feature this product on homepage</span>
              </div>

              <div className="form-group">
                <label className="form-label">Product Image</label>
                <div className={`image-upload-area ${imagePreview ? 'has-image' : ''}`} onClick={() => document.getElementById('image-file-input').click()}>
                  {imagePreview ? (
                    <img src={imagePreview} alt="Preview" className="image-preview" />
                  ) : (
                    <>
                      <div className="upload-icon">📸</div>
                      <div className="upload-text">Click to upload product image</div>
                      <div className="upload-hint">Supports PNG, JPG, JPEG</div>
                    </>
                  )}
                </div>
                <input
                  id="image-file-input"
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  style={{ display: 'none' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem' }}>
                <button
                  type="button"
                  onClick={() => setShowFormModal(false)}
                  className="btn btn-secondary"
                  style={{ flex: 1 }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ flex: 1 }}
                  disabled={formLoading}
                >
                  {formLoading ? 'Saving...' : 'Save Product ✨'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Delete Modal */}
      {showConfirmModal && (
        <div className="modal-overlay">
          <div className="modal-content confirm-dialog">
            <div className="icon">🗑️</div>
            <h3>Delete Product?</h3>
            <p>Are you sure you want to delete this product? This action cannot be undone.</p>
            <div className="actions">
              <button onClick={() => setShowConfirmModal(false)} className="btn btn-secondary btn-sm">
                Cancel
              </button>
              <button onClick={handleDeleteProduct} className="btn btn-whatsapp btn-sm" style={{ background: '#e74c3c' }}>
                Yes, Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
