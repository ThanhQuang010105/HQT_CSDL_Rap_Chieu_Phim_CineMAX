import React from 'react';
import { ToastProvider } from '../components/ui/Toast';
import { Link, Route, Routes, useLocation } from 'react-router-dom';
import CustomerLayout from '../layouts/CustomerLayout';
import { SessionProvider } from '../features/auth/Session';
import { CatalogProvider } from '../features/movies/Catalog';
import { Home, MovieDetail } from '../features/movies/Movies';
import CinemaPage from '../features/cinemas/CinemaPage';
import ShowtimesPage from '../features/cinemas/ShowtimesPage';
import { BookingProvider } from '../features/booking/BookingState';
import ActiveBooking from '../features/booking/ActiveBooking';
import SelectSeats from '../features/booking/SelectSeats';
import Cart from '../features/booking/Cart';
import AddConcessions from '../features/concessions/AddConcessions';
import Checkout from '../features/payment/Checkout';
import IssuedTicket from '../features/tickets/IssuedTicket';
import { GuestLookup, TicketHistory } from '../features/tickets/TicketLookup';
import StandaloneConcessions from '../features/concessions/StandaloneConcessions';
import StandaloneOrder from '../features/concessions/StandaloneOrder';
import { LoginPage, AccountPage } from '../features/profile/AccountPages';
import InformationPage from '../features/information/InformationPage';
import CinemaDirectory from '../features/information/CinemaDirectory';

function AppRoutes() {
  const { pathname, search } = useLocation();
  return <Routes>
    <Route element={<CustomerLayout />}>
      <Route index element={<Home />} />
      <Route path="phim" element={<Home />} />
      <Route path="phim-sap-chieu" element={<Home />} />
      <Route path="phim/:id" element={<MovieDetail />} />
      <Route path="rap/:id" element={<CinemaPage key={pathname} />} />
      <Route path="lich-chieu" element={<ShowtimesPage />} />
      <Route path="he-thong-rap" element={<CinemaDirectory />} />
      <Route path="thong-tin/:slug" element={<InformationPage />} />
      <Route path="dat-ve/:showId" element={<SelectSeats key={pathname} />} />
      <Route path="bap-nuoc-kem/:id" element={<ActiveBooking page={AddConcessions} key={pathname} />} />
      <Route path="thanh-toan/:id" element={<ActiveBooking page={Checkout} key={pathname} />} />
      <Route path="ve/:id" element={<IssuedTicket key={pathname + search} />} />
      <Route path="ve-cua-toi" element={<TicketHistory />} />
      <Route path="tra-cuu-ve" element={<GuestLookup />} />
      <Route path="gio-hang" element={<Cart />} />
      <Route path="bap-nuoc" element={<StandaloneConcessions />} />
      <Route path="bap-nuoc/thanh-toan/:id" element={<StandaloneOrder />} />
      <Route path="bap-nuoc/don/:id" element={<StandaloneOrder />} />
      <Route path="dang-nhap" element={<LoginPage />} />
      {['dang-ky', 'ho-so', 'quen-mat-khau', 'doi-mat-khau'].map(mode =>
        <Route key={mode} path={mode} element={<AccountPage key={mode} mode={mode} />} />)}
      <Route path="*" element={<section className="view-panel active"><h1>Không tìm thấy trang</h1><Link to="/">Về trang chủ</Link></section>} />
    </Route>
  </Routes>;
}

export default function App() {
  return <ToastProvider><SessionProvider><CatalogProvider><BookingProvider><AppRoutes /></BookingProvider></CatalogProvider></SessionProvider></ToastProvider>;
}
