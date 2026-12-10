import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

export interface RazorpaySuccessPayload {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

export interface RazorpayCheckoutModalProps {
  visible: boolean;
  orderId: string;
  amount: number;
  currency: string;
  keyId: string;
  userName?: string;
  userEmail?: string;
  onSuccess: (payload: RazorpaySuccessPayload) => void;
  onFailure: (message: string) => void;
  onClose: () => void;
}

function serializeForInlineScript(data: Record<string, unknown>): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

export default function RazorpayCheckoutModal({
  visible,
  orderId,
  amount,
  currency,
  keyId,
  userName,
  userEmail,
  onSuccess,
  onFailure,
  onClose,
}: RazorpayCheckoutModalProps) {
  const [webLoading, setWebLoading] = useState(true);

  const checkoutHtml = useMemo(() => {
    const configJson = serializeForInlineScript({
      key: keyId,
      amount,
      currency,
      name: 'MediVault Pro',
      description: 'MediVault Pro Lifetime Upgrade',
      order_id: orderId,
      prefill: {
        name: userName?.trim() || '',
        email: userEmail?.trim() || '',
      },
      theme: {
        color: '#0F766E',
      },
    });

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <title>MediVault Pro Checkout</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background-color: #F8FAFC;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0F172A;
      text-align: center;
    }
    .box {
      max-width: 320px;
      background: #FFFFFF;
      border: 1px solid #E2E8F0;
      border-radius: 16px;
      padding: 24px;
    }
    .title {
      font-size: 18px;
      font-weight: 700;
      margin: 0 0 8px 0;
    }
    .sub {
      font-size: 14px;
      color: #64748B;
      margin: 0 0 18px 0;
      line-height: 1.4;
    }
    .btn {
      width: 100%;
      border: none;
      border-radius: 12px;
      background-color: #0F766E;
      color: #FFFFFF;
      font-size: 15px;
      font-weight: 700;
      padding: 12px 16px;
      cursor: pointer;
    }
  </style>
</head>
<body>
  <div class="box">
    <p class="title">Opening Secure Checkout</p>
    <p class="sub">Connecting to Razorpay for your MediVault Pro upgrade...</p>
    <button id="retryBtn" class="btn" type="button" onclick="openCheckout()">Pay Now</button>
  </div>

  <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
  <script>
    var baseOptions = ${configJson};
    var hasFinished = false;

    function postToApp(payload) {
      if (window.ReactNativeWebView && typeof window.ReactNativeWebView.postMessage === 'function') {
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
    }

    function openCheckout() {
      if (typeof window.Razorpay !== 'function') {
        postToApp({
          type: 'PAYMENT_FAILED',
          message: 'Unable to load Razorpay Checkout. Please check your internet connection.'
        });
        return;
      }

      var options = Object.assign({}, baseOptions, {
        handler: function (response) {
          hasFinished = true;
          postToApp({
            type: 'PAYMENT_SUCCESS',
            razorpay_payment_id: response.razorpay_payment_id || '',
            razorpay_order_id: response.razorpay_order_id || '',
            razorpay_signature: response.razorpay_signature || ''
          });
        },
        modal: {
          ondismiss: function () {
            if (!hasFinished) {
              postToApp({ type: 'DISMISSED' });
            }
          }
        }
      });

      var rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (response) {
        hasFinished = true;
        var reason =
          (response && response.error && (response.error.description || response.error.reason)) ||
          'Payment failed. Please try again.';
        postToApp({
          type: 'PAYMENT_FAILED',
          message: String(reason)
        });
      });

      rzp.open();
    }

    window.addEventListener('load', function () {
      setTimeout(openCheckout, 250);
    });
  </script>
</body>
</html>`;
  }, [keyId, amount, currency, orderId, userName, userEmail]);

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const parsed = JSON.parse(event.nativeEvent.data) as {
        type?: string;
        razorpay_payment_id?: string;
        razorpay_order_id?: string;
        razorpay_signature?: string;
        message?: string;
      };

      if (parsed.type === 'PAYMENT_SUCCESS') {
        if (
          typeof parsed.razorpay_payment_id === 'string' &&
          parsed.razorpay_payment_id &&
          typeof parsed.razorpay_order_id === 'string' &&
          parsed.razorpay_order_id &&
          typeof parsed.razorpay_signature === 'string' &&
          parsed.razorpay_signature
        ) {
          onSuccess({
            razorpay_payment_id: parsed.razorpay_payment_id,
            razorpay_order_id: parsed.razorpay_order_id,
            razorpay_signature: parsed.razorpay_signature,
          });
        } else {
          onFailure('Incomplete payment confirmation received from Razorpay.');
        }
        return;
      }

      if (parsed.type === 'PAYMENT_FAILED') {
        onFailure(parsed.message || 'Payment could not be completed.');
        return;
      }

      if (parsed.type === 'DISMISSED') {
        onClose();
      }
    } catch {
      onFailure('Unexpected response from checkout window.');
    }
  };

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.topBar}>
          <View style={styles.titleRow}>
            <Ionicons name="shield-checkmark-outline" size={18} color="#0F766E" />
            <Text style={styles.topTitle}>MediVault Pro Checkout</Text>
          </View>
          <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn}>
            <Ionicons name="close" size={22} color="#334155" />
          </Pressable>
        </View>

        <View style={styles.webContainer}>
          <WebView
            source={{ html: checkoutHtml, baseUrl: 'https://checkout.razorpay.com' }}
            originWhitelist={['https://*', 'about:blank']}
            javaScriptEnabled
            domStorageEnabled
            thirdPartyCookiesEnabled
            mixedContentMode="never"
            onLoadStart={() => setWebLoading(true)}
            onLoadEnd={() => setWebLoading(false)}
            onError={() => {
              setWebLoading(false);
              onFailure('Could not load Razorpay Checkout. Please check your connection.');
            }}
            onMessage={handleMessage}
            style={styles.webView}
          />
          {webLoading ? (
            <View style={styles.loadingOverlay} pointerEvents="none">
              <ActivityIndicator size="large" color="#0F766E" />
              <Text style={styles.loadingText}>Loading secure checkout...</Text>
            </View>
          ) : null}
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  closeBtn: {
    padding: 4,
  },
  webContainer: {
    flex: 1,
    position: 'relative',
  },
  webView: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(248, 250, 252, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  loadingText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
});
