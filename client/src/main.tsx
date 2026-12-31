import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Route, Routes, useParams } from 'react-router-dom';
import { api, Note, User } from './lib';
import Home from './pages/Home';
import Shop from './pages/Shop';
import ProductPage from './pages/ProductPage';
import Account from './pages/Account';
import AdminApp from './admin/AdminApp';
import Cart from './pages/Cart';
import Orders from './pages/Orders';
import { About, Contact, Faq, Footer, Header, PolicyPage } from './Layout';
import Wishlist from './pages/Wishlist';
import './index.css';

function Store() {
  const [user, setUser] = useState<User | null>(null);
  useEffect(() => { api<User>('/auth/me').then(setUser).catch(() => {}); }, []);
  return (
    <div className="flex min-h-screen flex-col font-sans text-black">
      <Header user={user} />
      <main className="flex-1">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/shop" element={<Shop />} />
          <Route path="/product/:slug" element={<ProductPage />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/wishlist" element={<Wishlist />} />
          <Route path="/about" element={<About />} />
          <Route path="/faq" element={<Faq />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/policies/:slug" element={<PolicyRoute />} />
          <Route path="/account" element={<Account user={user} setUser={setUser} />} />
          <Route path="*" element={<Note text="Page not found." />} />
        </Routes>
      </main>
      <Footer />
    </div>
  );
}

function PolicyRoute() {
  const { slug } = useParams();
  return <PolicyPage slug={slug} />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode><BrowserRouter><Routes><Route path="/admin/*" element={<AdminApp />} /><Route path="*" element={<Store />} /></Routes></BrowserRouter></React.StrictMode>,
);
