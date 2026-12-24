import mongoose, { Schema, type Document, type Model } from 'mongoose';
import {
  ACCOMMODATION_PREFERENCES,
  FOOD_PREFERENCES,
  TICKET_STATUSES,
  TRANSPORT_PREFERENCES,
  TRAVEL_STYLES,
  type TicketStatus,
} from '@yatra-mitra/shared';

export interface ITrip extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  startingCity: string;
  destination: string;
  preferredRegion?: string;
  scope: 'domestic' | 'international';
  startDate: string;
  days: number;
  travellers: number;
  totalBudgetPaise: number;
  travelStyle: string;
  transportPreference: string;
  accommodationPreference: string;
  foodPreference: string;
  activitiesPreference: string[];
  budgetAllocation: {
    transportPaise: number;
    accommodationPaise: number;
    foodPaise: number;
    activitiesPaise: number;
    localTransportPaise: number;
    emergencyBufferPaise: number;
    totalEstimatedPaise: number;
  };
  feasibility: {
    isRealistic: boolean;
    status: 'comfortable' | 'tight' | 'unrealistic';
    minimumRecommendedPaise: number;
    message: string;
    alternatives: { name: string; reason: string; estimatedTotalPaise: number }[];
  };
  transportSuggestions: string[];
  accommodationSuggestions: string[];
  foodSuggestions: string[];
  seasonalNote: string;
  providerUsed: 'fallback' | 'gemini' | 'openai';
  isSaved: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const tripSchema = new Schema<ITrip>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    startingCity: { type: String, required: true },
    destination: { type: String, required: true },
    preferredRegion: { type: String },
    scope: { type: String, enum: ['domestic', 'international'], default: 'domestic' },
    startDate: { type: String, required: true },
    days: { type: Number, required: true, min: 1, max: 21 },
    travellers: { type: Number, required: true, min: 1, max: 20 },
    totalBudgetPaise: { type: Number, required: true, min: 0 },
    travelStyle: { type: String, enum: TRAVEL_STYLES, required: true },
    transportPreference: { type: String, enum: TRANSPORT_PREFERENCES, required: true },
    accommodationPreference: { type: String, enum: ACCOMMODATION_PREFERENCES, required: true },
    foodPreference: { type: String, enum: FOOD_PREFERENCES, required: true },
    activitiesPreference: { type: [String], default: [] },
    budgetAllocation: {
      transportPaise: Number,
      accommodationPaise: Number,
      foodPaise: Number,
      activitiesPaise: Number,
      localTransportPaise: Number,
      emergencyBufferPaise: Number,
      totalEstimatedPaise: Number,
    },
    feasibility: {
      isRealistic: Boolean,
      status: { type: String, enum: ['comfortable', 'tight', 'unrealistic'] },
      minimumRecommendedPaise: Number,
      message: String,
      alternatives: [
        {
          name: String,
          reason: String,
          estimatedTotalPaise: Number,
        },
      ],
    },
    transportSuggestions: { type: [String], default: [] },
    accommodationSuggestions: { type: [String], default: [] },
    foodSuggestions: { type: [String], default: [] },
    seasonalNote: { type: String, default: '' },
    providerUsed: { type: String, enum: ['fallback', 'gemini', 'openai'], default: 'fallback' },
    isSaved: { type: Boolean, default: true },
  },
  { timestamps: true }
);

tripSchema.index({ userId: 1, createdAt: -1 });

export interface IItinerary extends Document {
  tripId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  days: {
    dayNumber: number;
    title: string;
    summary: string;
    morning: string;
    afternoon: string;
    evening: string;
    stayNote: string;
    foodNote: string;
    travelTip: string;
    estimatedCostPaise: number;
    area: string;
  }[];
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

const itinerarySchema = new Schema<IItinerary>(
  {
    tripId: { type: Schema.Types.ObjectId, ref: 'Trip', required: true, unique: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    days: [
      {
        dayNumber: { type: Number, required: true },
        title: { type: String, required: true },
        summary: { type: String, default: '' },
        morning: { type: String, default: '' },
        afternoon: { type: String, default: '' },
        evening: { type: String, default: '' },
        stayNote: { type: String, default: '' },
        foodNote: { type: String, default: '' },
        travelTip: { type: String, default: '' },
        estimatedCostPaise: { type: Number, default: 0 },
        area: { type: String, default: '' },
      },
    ],
    version: { type: Number, default: 1 },
  },
  { timestamps: true }
);

export interface IReview extends Document {
  userId: mongoose.Types.ObjectId;
  userName: string;
  targetType: 'destination' | 'hotel' | 'package' | 'flight' | 'bus' | 'cab' | 'train';
  targetId: string;
  rating: number;
  title: string;
  comment: string;
  isApproved: boolean;
  createdAt: Date;
}

const reviewSchema = new Schema<IReview>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    userName: { type: String, required: true },
    targetType: {
      type: String,
      enum: ['destination', 'hotel', 'package', 'flight', 'bus', 'cab', 'train'],
      required: true,
      index: true,
    },
    targetId: { type: String, required: true, index: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, required: true, maxlength: 120 },
    comment: { type: String, required: true, maxlength: 1500 },
    isApproved: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

reviewSchema.index({ targetType: 1, targetId: 1, isApproved: 1 });

export interface IFavorite extends Document {
  userId: mongoose.Types.ObjectId;
  itemType: 'destination' | 'package' | 'hotel';
  itemId: string;
  title: string;
  subtitle?: string;
  imageUrl?: string;
  slug?: string;
  pricePaise?: number;
  createdAt: Date;
}

const favoriteSchema = new Schema<IFavorite>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    itemType: { type: String, enum: ['destination', 'package', 'hotel'], required: true },
    itemId: { type: String, required: true },
    title: { type: String, required: true },
    subtitle: { type: String },
    imageUrl: { type: String },
    slug: { type: String },
    pricePaise: { type: Number },
  },
  { timestamps: true }
);

favoriteSchema.index({ userId: 1, itemType: 1, itemId: 1 }, { unique: true });

export interface INotification extends Document {
  userId: mongoose.Types.ObjectId;
  title: string;
  message: string;
  type: 'booking' | 'payment' | 'refund' | 'trip' | 'system' | 'support';
  isRead: boolean;
  link?: string;
  createdAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: {
      type: String,
      enum: ['booking', 'payment', 'refund', 'trip', 'system', 'support'],
      default: 'system',
    },
    isRead: { type: Boolean, default: false, index: true },
    link: { type: String },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });

export interface ISupportTicket extends Document {
  ticketNumber: string;
  userId: mongoose.Types.ObjectId;
  userEmail: string;
  userName: string;
  subject: string;
  category: 'booking' | 'payment' | 'refund' | 'technical' | 'customization' | 'general';
  bookingReference?: string;
  priority: 'low' | 'medium' | 'high';
  status: TicketStatus;
  messages: { senderRole: 'customer' | 'admin'; senderName: string; body: string; sentAt: Date }[];
  createdAt: Date;
  updatedAt: Date;
}

const supportTicketSchema = new Schema<ISupportTicket>(
  {
    ticketNumber: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    userEmail: { type: String, required: true },
    userName: { type: String, required: true },
    subject: { type: String, required: true, maxlength: 160 },
    category: {
      type: String,
      enum: ['booking', 'payment', 'refund', 'technical', 'customization', 'general'],
      required: true,
    },
    bookingReference: { type: String },
    priority: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    status: { type: String, enum: TICKET_STATUSES, default: 'open', index: true },
    messages: [
      {
        senderRole: { type: String, enum: ['customer', 'admin'], required: true },
        senderName: { type: String, required: true },
        body: { type: String, required: true },
        sentAt: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);

supportTicketSchema.index({ userId: 1, createdAt: -1 });

export interface IAuditLog extends Document {
  actorId?: mongoose.Types.ObjectId;
  actorEmail?: string;
  actorRole?: string;
  action: string;
  entityType: string;
  entityId?: string;
  summary: string;
  metadata?: Record<string, unknown>;
  ipAddress?: string;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    actorEmail: { type: String },
    actorRole: { type: String },
    action: { type: String, required: true, index: true },
    entityType: { type: String, required: true, index: true },
    entityId: { type: String },
    summary: { type: String, required: true },
    metadata: { type: Schema.Types.Mixed },
    ipAddress: { type: String },
  },
  { timestamps: true }
);

auditLogSchema.index({ createdAt: -1 });

export interface INewsletterSubscriber extends Document {
  email: string;
  subscribedAt: Date;
  isActive: boolean;
}

const newsletterSchema = new Schema<INewsletterSubscriber>({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  subscribedAt: { type: Date, default: Date.now },
  isActive: { type: Boolean, default: true },
});

export interface IPackageCustomization extends Document {
  packageId: mongoose.Types.ObjectId;
  userId?: mongoose.Types.ObjectId;
  preferredDate: string;
  travellers: number;
  budgetPaise?: number;
  notes: string;
  contactEmail: string;
  contactPhone: string;
  status: 'new' | 'reviewed' | 'quoted' | 'closed';
  createdAt: Date;
}

const packageCustomizationSchema = new Schema<IPackageCustomization>(
  {
    packageId: { type: Schema.Types.ObjectId, ref: 'HolidayPackage', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User' },
    preferredDate: { type: String, required: true },
    travellers: { type: Number, required: true },
    budgetPaise: { type: Number },
    notes: { type: String, required: true },
    contactEmail: { type: String, required: true },
    contactPhone: { type: String, required: true },
    status: { type: String, enum: ['new', 'reviewed', 'quoted', 'closed'], default: 'new' },
  },
  { timestamps: true }
);

export interface ISiteContent extends Document {
  key: string;
  title: string;
  subtitle?: string;
  body?: string;
  ctaLabel?: string;
  ctaLink?: string;
  isActive: boolean;
  updatedBy?: mongoose.Types.ObjectId;
}

const siteContentSchema = new Schema<ISiteContent>(
  {
    key: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    subtitle: { type: String },
    body: { type: String },
    ctaLabel: { type: String },
    ctaLink: { type: String },
    isActive: { type: Boolean, default: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export interface ISystemSetting extends Document {
  key: string;
  value: unknown;
  description: string;
  updatedBy?: mongoose.Types.ObjectId;
}

const systemSettingSchema = new Schema<ISystemSetting>(
  {
    key: { type: String, required: true, unique: true },
    value: { type: Schema.Types.Mixed, required: true },
    description: { type: String, default: '' },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const Trip: Model<ITrip> = mongoose.models.Trip || mongoose.model<ITrip>('Trip', tripSchema);
export const Itinerary: Model<IItinerary> =
  mongoose.models.Itinerary || mongoose.model<IItinerary>('Itinerary', itinerarySchema);
export const Review: Model<IReview> = mongoose.models.Review || mongoose.model<IReview>('Review', reviewSchema);
export const Favorite: Model<IFavorite> =
  mongoose.models.Favorite || mongoose.model<IFavorite>('Favorite', favoriteSchema);
export const Notification: Model<INotification> =
  mongoose.models.Notification || mongoose.model<INotification>('Notification', notificationSchema);
export const SupportTicket: Model<ISupportTicket> =
  mongoose.models.SupportTicket || mongoose.model<ISupportTicket>('SupportTicket', supportTicketSchema);
export const AuditLog: Model<IAuditLog> =
  mongoose.models.AuditLog || mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
export const NewsletterSubscriber: Model<INewsletterSubscriber> =
  mongoose.models.NewsletterSubscriber ||
  mongoose.model<INewsletterSubscriber>('NewsletterSubscriber', newsletterSchema);
export const PackageCustomization: Model<IPackageCustomization> =
  mongoose.models.PackageCustomization ||
  mongoose.model<IPackageCustomization>('PackageCustomization', packageCustomizationSchema);
export const SiteContent: Model<ISiteContent> =
  mongoose.models.SiteContent || mongoose.model<ISiteContent>('SiteContent', siteContentSchema);
export const SystemSetting: Model<ISystemSetting> =
  mongoose.models.SystemSetting || mongoose.model<ISystemSetting>('SystemSetting', systemSettingSchema);
