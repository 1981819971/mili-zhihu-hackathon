package com.mili.app;

/**
 * 中文姓名 → 拼音首字母（2026-11-18）
 *
 * 菲尔特：「输入名字的首字母才不会错，首字母是首选。」
 * "黄圣甜" → "hst"，"女儿" → "ne"。
 *
 * 高频字直接表 + GB2312 区位码兜底。
 * 不能只靠 getBytes("GB2312")——Android16 上该编码行为不可靠（实测"圣甜"转不出来）。
 */
public final class Pinyin {
    private Pinyin() {}

    private static final int[] BOUND = {
            1601,1637,1833,2078,2274,2302,2433,2594,2787,3106,
            3212,3472,3635,3722,3730,3858,4027,4086,4390,4558,
            4684,4925,5249,5600
    };
    private static final char[] LETTER = {
            'a','b','c','d','e','f','g','h','j','k',
            'l','m','n','o','p','q','r','s','t','w','x','y','z'
    };

    /** 高频字直接映射（汉字+首字母成对）。覆盖常见姓氏、名字常用字、亲属称呼。
        实测环境 Android16 上 GB2312 编码不可靠，这张表是首字母正确率的关键。 */
    private static final String DIRECT =
            "黄h圣s盛s甜t田t女n儿e王w炳b皓h张z伟w李l昌c洪h刘l陈c杨y赵z周z吴w徐x孙s马m朱z胡h郭g何h高g" +
            "林l罗l郑z梁l谢x宋s唐t许x韩h冯f邓d曹c曾z彭p肖x田t董d袁y潘p于y蒋j蔡c余y杜d叶y程c苏s" +
            "魏w吕l丁d沈s任r姚y卢l姜j崔c钟z谭t陆l汪w范f金j石s廖l贾j夏x韦w付f方f白b邹z孟m熊x秦q" +
            "邱q江j尹y薛x闫y段d雷l侯h龙l史s陶t黎l贺h顾g毛m郝h龚g邵s万w钱q严y武w戴d莫m孔k向x汤t" +
            "老l伴b闺g子z媳x婿x爸b妈m爷y奶n哥g姐j弟d妹m叔s伯b舅j姨y姑g" +
            "婷t静j敏m丽l芳f娜n娟j艳y燕y霞x梅m兰l菊j凤f玲l珍z珠z莹y" +
            "建j国g华h明m强q军j文w辉h鹏p飞f翔x宇y轩x晨c浩h泽z涵h博b涛t" +
            "佳j欣x怡y悦y睿r哲z思s琪q瑶y琳l彤t嘉j宁n安a平p";

    private static char firstLetter(char c) {
        for (int i = 0; i + 1 < DIRECT.length(); i += 2) {
            if (DIRECT.charAt(i) == c) return DIRECT.charAt(i + 1);
        }
        if (c >= 0x4E00 && c <= 0x9FA5) {
            try {
                byte[] gb = String.valueOf(c).getBytes("GB2312");
                if (gb.length >= 2) {
                    int hi = gb[0] & 0xFF, lo = gb[1] & 0xFF;
                    if (hi >= 0xB0 && lo >= 0xA1) {
                        int code = ((hi - 160) << 8) | (lo - 160);
                        for (int i = BOUND.length - 1; i >= 0; i--) {
                            if (code >= BOUND[i]) return LETTER[i];
                        }
                    }
                }
            } catch (Exception ignored) {}
        }
        return c;
    }

    /** "黄圣甜" → "hst"；非汉字原样保留 */
    public static String initials(String name) {
        if (name == null) return "";
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < name.length(); i++) sb.append(firstLetter(name.charAt(i)));
        return sb.toString();
    }
}
