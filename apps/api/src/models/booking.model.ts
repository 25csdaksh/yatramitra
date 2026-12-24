import mongoose, { Schema, type Document, type Model } from 'mongoose';
import {
  BOOKING_STATUSES,
  BOOKING_TYPES,
  PAYMENT_STATUSES,
  REFUND_STATUSES,
  type BookingStatus,
  type BookingType,
  type PaymentStatus,
  type RefundStatus,
} from '@yatra-mitra/shared';

export interface IBooking extends Document {
  bookingReference: string;
  userId: mongoose.Types.ObjectId;
  bookingType: BookingType;
  itemId: mongoose.Types.ObjectId;
  subItemId?: string;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  refundStatus?: RefundStatus;
  travelDate: string;
  returnDate?: string;
  quantity: number;
  seatNumbers: string[];
  boardingPoint?: string;
  droppingPoint?: string;
  pickupLocation?: string;
  dropLocation?: string;
  estimatedDistanceKm?: number;
  tripType?: 'one_way' | 'round_trip';
  specialRequests?: string;
  contactEmail: string;
  contactPhone: string;
  itemSnapshot: {
    title: string;
    subtitle?: string;
    imageUrl?: string;
    provider: string;
    origin?: string;
    destination?: string;
    referenceCode?: string;
    meta?: Record<string, unknown>;
    isDemoInventory: boolean;
  };
  pricing: {
    baseAmountPaise: number;
    taxesAndFeesPaise: number;
    discountPaise: number;
    totalAmountPaise: number;
    currency: 'INR';
    couponCode?: string;
  };
  cancellationReason?: string;
  cancelledAt?: Date;
  confirmedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const bookingSchema = new Schema<IBooking>(
  {
    bookingReference: { type: String, required: true, unique: true, uppercase: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    bookingType: { type: String, enum: BOOKING_TYPES, required: true, index: true },
    itemId: { type: Schema.Types.ObjectId, required: true, index: true },
    subItemId: { type: String },
    status: { type: String, enum: BOOKING_STATUSES, default: 'pending_payment', index: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, default: 'created', index: true },
    refundStatus: { type: String, enum: REFUND_STATUSES },
    travelDate: { type: String, required: true, index: true },
    returnDate: { type: String },
    quantity: { type: Number, required: true, min: 1, default: 1 },
    seatNumbers: { type: [String], default: [] },
    boardingPoint: { type: String },
    droppingPoint: { type: String },
    pickupLocation: { type: String },
    dropLocation: { type: String },
    estimatedDistanceKm: { type: Number },
    tripType: { type: String, enum: ['one_way', 'round_trip'] },
    specialRequests: { type: String, maxlength: 500 },
    contactEmail: { type: String, required: true },
    contactPhone: { type: String, required: true },
    itemSnapshot: {
      title: { type: String, required: true },
      subtitle: { type: String },
      imageUrl: { type: String },
      provider: { type: String, default: 'demo' },
      origin: { type: String },
      destination: { type: String },
      referenceCode: { type: String },
      meta: { type: Schema.Types.Mixed },
      isDemoInventory: { type: Boolean, default: true },
    },
    pricing: {
      baseAmountPaise: { type: Number, required: true, min: 0 },
      taxesAndFeesPaise: { type: Number, required: true, min: 0 },
      discountPaise: { type: Number, required: true, min: 0, default: 0 },
      totalAmountPaise: { type: Number, required: true, min: 0 },
      currency: { type: String, default: 'INR', immutable: true },
      couponCode: { type: String },
    },
    cancellationReason: { type: String },
    cancelledAt: { type: Date },
    confirmedAt: { type: Date },
  },
  { timestamps: true }
);

bookingSchema.index({ userId: 1, createdAt: -1 });
bookingSchema.index({ userId: 1, status: 1, createdAt: -1 });
bookingSchema.index({ status: 1, bookingType: 1, createdAt: -1 });

export interface IBookingPassenger extends Document {
  bookingId: mongoose.Types.ObjectId;
  fullName: string;
  age: number;
  gender: 'male' | 'female' | 'other';
  seatNumber?: string;
  idType: 'aadhaar' | 'passport' | 'driving_license' | 'voter_id' | 'none';
  idNumberLast4?: string;
}

const bookingPassengerSchema = new Schema<IBookingPassenger>(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    fullName: { type: String, required: true, trim: true },
    age: { type: Number, required: true, min: 0, max: 120 },
    gender: { type: String, enum: ['male', 'female', 'other'], required: true },
    seatNumber: { type: String },
    idType: {
      type: String,
      enum: ['aadhaar', 'passport', 'driving_license', 'voter_id', 'none'],
      default: 'none',
    },
    idNumberLast4: { type: String, maxlength: 8 },
  },
  { timestamps: true }
);

export interface IPayment extends Document {
  bookingId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  provider: 'demo' | 'razorpay';
  providerOrderId: string;
  providerPaymentId?: string;
  providerSignature?: string;
  amountPaise: number;
  currency: 'INR';
  status: PaymentStatus;
  failureReason?: string;
  verifiedAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<IPayment>(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    provider: { type: String, enum: ['demo', 'razorpay'], required: true, immutable: true },
    providerOrderId: { type: String, required: true, unique: true, index: true },
    providerPaymentId: { type: String, sparse: true, unique: true },
    providerSignature: { type: String },
    amountPaise: { type: Number, required: true, min: 0, immutable: true },
    currency: { type: String, default: 'INR', immutable: true },
    status: { type: String, enum: PAYMENT_STATUSES, default: 'created', index: true },
    failureReason: { type: String },
    verifiedAt: { type: Date },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: true }
);

paymentSchema.index({ status: 1, createdAt: -1 });
paymentSchema.index({ bookingId: 1, status: 1 });
paymentSchema.index({ userId: 1, createdAt: -1 });

export interface IRefund extends Document {
  bookingId: mongoose.Types.ObjectId;
  paymentId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  amountPaise: number;
  reason: string;
  status: RefundStatus;
  providerRefundId?: string;
  processedBy?: mongoose.Types.ObjectId;
  processedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const refundSchema = new Schema<IRefund>(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true, unique: true, index: true },
    paymentId: { type: Schema.Types.ObjectId, ref: 'Payment', required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amountPaise: { type: Number, required: true, min: 0 },
    reason: { type: String, required: true, maxlength: 500 },
    status: { type: String, enum: REFUND_STATUSES, default: 'requested', index: true },
    providerRefundId: { type: String },
    processedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    processedAt: { type: Date },
  },
  { timestamps: true }
);

refundSchema.index({ userId: 1, createdAt: -1 });

export interface ICoupon extends Document {
  code: string;
  title: string;
  description?: string;
  discountType: 'percentage' | 'flat';
  discountValue: number; // percent 1-60 OR flat paise
  maxDiscountPaise?: number;
  minBookingPaise: number;
  applicableTypes: BookingType[];
  usageLimit: number;
  usedCount: number;
  validFrom: Date;
  validUntil: Date;
  isActive: boolean;
}

const couponSchema = new Schema<ICoupon>(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    title: { type: String, required: true },
    description: { type: String },
    discountType: { type: String, enum: ['percentage', 'flat'], required: true },
    discountValue: { type: Number, required: true, min: 1 },
    maxDiscountPaise: { type: Number, min: 0 },
    minBookingPaise: { type: Number, default: 0, min: 0 },
    applicableTypes: [{ type: String, enum: BOOKING_TYPES }],
    usageLimit: { type: Number, default: 1000, min: 1 },
    usedCount: { type: Number, default: 0, min: 0 },
    validFrom: { type: Date, required: true },
    validUntil: { type: Date, required: true },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

export interface IIdempotencyKey extends Document {
  key: string;
  scope: string;
  statusCode: number;
  responseBody: unknown;
  expiresAt: Date;
}

const idempotencyKeySchema = new Schema<IIdempotencyKey>(
  {
    key: { type: String, required: true },
    scope: { type: String, required: true },
    statusCode: { type: Number, required: true },
    responseBody: { type: Schema.Types.Mixed, required: true },
    expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  },
  { timestamps: true }
);

idempotencyKeySchema.index({ key: 1, scope: 1 }, { unique: true });

export const Booking: Model<IBooking> = mongoose.models.Booking || mongoose.model<IBooking>('Booking', bookingSchema);
export const BookingPassenger: Model<IBookingPassenger> =
  mongoose.models.BookingPassenger || mongoose.model<IBookingPassenger>('BookingPassenger', bookingPassengerSchema);
export const Payment: Model<IPayment> = mongoose.models.Payment || mongoose.model<IPayment>('Payment', paymentSchema);
export const Refund: Model<IRefund> = mongoose.models.Refund || mongoose.model<IRefund>('Refund', refundSchema);
export const Coupon: Model<ICoupon> = mongoose.models.Coupon || mongoose.model<ICoupon>('Coupon', couponSchema);
export const IdempotencyKey: Model<IIdempotencyKey> =
  mongoose.models.IdempotencyKey || mongoose.model<IIdempotencyKey>('IdempotencyKey', idempotencyKeySchema);
