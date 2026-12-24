import { Link } from 'react-router-dom';
import { Compass, Mail, MapPin, ShieldCheck } from 'lucide-react';
import { APP_TAGLINE } from '@yatra-mitra/shared';

export function Footer() {
  return (
    <footer className="bg-forest text-cream/90 mt-20">
      <div className="ym-container py-14 grid gap-10 md:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-4">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center border border-white/15">
              <Compass className="h-5 w-5 text-gold" />
            </div>
            <span className="font-heading text-xl font-bold text-white">Yatra Mitra</span>
          </Link>
          <p className="text-sm text-cream/75 leading-relaxed">{APP_TAGLINE}</p>
          <p className="text-xs text-cream/65 leading-relaxed flex items-start gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-gold mt-0.5" />
            Primary Market: India · Currency: INR (₹) · Timezone: Asia/Kolkata
          </p>
        </div>

        <div>
          <h4 className="font-heading font-semibold text-white mb-3 text-sm uppercase tracking-wider">Travel Categories</h4>
          <ul className="space-y-2 text-sm text-cream/75">
            <li><Link className="hover:text-gold transition" to="/flights">Flights</Link></li>
            <li><Link className="hover:text-gold transition" to="/hotels">Hotels & Stays</Link></li>
            <li><Link className="hover:text-gold transition" to="/trains">Trains (Demo Schedule)</Link></li>
            <li><Link className="hover:text-gold transition" to="/buses">Buses & Seat Selection</Link></li>
            <li><Link className="hover:text-gold transition" to="/cabs">Cabs & Transfers</Link></li>
            <li><Link className="hover:text-gold transition" to="/packages">Holiday Packages</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-heading font-semibold text-white mb-3 text-sm uppercase tracking-wider">Explore & Plan</h4>
          <ul className="space-y-2 text-sm text-cream/75">
            <li><Link className="hover:text-gold transition" to="/destinations">All Destinations</Link></li>
            <li><Link className="hover:text-gold transition" to="/trip-planner">AI Smart Trip Planner</Link></li>
            <li><Link className="hover:text-gold transition" to="/dashboard/bookings">My Trips & Invoices</Link></li>
            <li><Link className="hover:text-gold transition" to="/dashboard/support">Help & Support</Link></li>
            <li><Link className="hover:text-gold transition" to="/login">Customer Sign In</Link></li>
          </ul>
        </div>

        <div className="space-y-3">
          <h4 className="font-heading font-semibold text-white mb-3 text-sm uppercase tracking-wider">Transparency</h4>
          <div className="rounded-xl border border-white/15 bg-white/5 p-3.5 text-xs text-cream/90 space-y-2">
            <p className="flex items-center gap-2 font-semibold text-cream">
              <ShieldCheck className="h-4 w-4 text-gold" />
              Demo Mode Disclosure
            </p>
            <p className="leading-relaxed">
              This build runs on clearly identified demo inventory and test payment adapters. No real carrier, IRCTC, or live payment charges occur.
            </p>
          </div>
          <p className="text-xs text-cream/70 flex items-center gap-2">
            <Mail className="h-3.5 w-3.5 text-gold" />
            support@yatramitra.in
          </p>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="ym-container py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-cream/65">
          <span>© {new Date().getFullYear()} Yatra Mitra. Crafted for mindful Indian travel.</span>
          <span>English · ગુજરાતી · हिन्दी</span>
        </div>
      </div>
    </footer>
  );
}
