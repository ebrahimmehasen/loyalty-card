package com.loyaltycard.loyalty_card

import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import android.os.Bundle
import io.flutter.embedding.android.FlutterActivity

class MainActivity : FlutterActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // قناة "الطلبات": أهمية عالية عشان "طلبك جاهز" يظهر فوق الشاشة
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel("orders", "الطلبات", NotificationManager.IMPORTANCE_HIGH).apply {
                description = "حالة طلباتك من التطبيق"
            }
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
    }
}
