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
            val nearby = NotificationChannel("nearby", "إنت قريب من فرع", NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = "تنبيه لما تقرب من فرع مكان بتجمع فيه نقط"
            }
            val offers = NotificationChannel("offers", "العروض", NotificationManager.IMPORTANCE_DEFAULT).apply {
                description = "عروض من الأماكن اللي عندك فيها كارت"
            }
            getSystemService(NotificationManager::class.java).createNotificationChannels(listOf(channel, nearby, offers))
        }
    }
}
