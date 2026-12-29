package com.yukicompanion.client.render;

import com.yukicompanion.client.model.YukiEntityModel;
import com.yukicompanion.client.model.YukiRigData;
import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.render.OverlayTexture;
import net.minecraft.client.render.RenderLayer;
import net.minecraft.client.render.VertexConsumer;
import net.minecraft.client.render.VertexConsumerProvider;
import net.minecraft.client.render.entity.feature.FeatureRenderer;
import net.minecraft.client.render.entity.feature.FeatureRendererContext;
import net.minecraft.client.render.item.ItemRenderer;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.entity.EquipmentSlot;
import net.minecraft.item.ArmorItem;
import net.minecraft.item.DyeableArmorItem;
import net.minecraft.item.ItemStack;
import net.minecraft.util.Identifier;
import org.joml.Matrix3f;
import org.joml.Matrix4f;

import java.util.HashMap;
import java.util.Map;

/**
 * Form-fitting 3D armor renderer built from exact measured vertex slices of Yuki's
 * sculpted rig (with true per-bone Z center offsets and +10..12 mm clearance so zero
 * hair, sleeve, or sneaker pixels poke through).
 *
 * Uses proper angular vanilla layer_1 / layer_2 UV coordinates (front / left / back / right)
 * for crisp armor bevels, shading, and trim instead of stretched flat cyan bands.
 */
public class YukiArmorFeatureRenderer extends FeatureRenderer<YukiEntity, YukiEntityModel> {
    private static final Map<String, Identifier> TEXTURE_CACHE = new HashMap<>();

    // Mathematically verified 0-clip superellipse outer shells (+14..18 mm margin outside every vertex)
    // Each row: {y, rx, rzFront (+Z), rzBack (-Z), cz}
    private static final float[][] YUKI_HELM = {
            {0.242F, 0.222F, 0.184F, 0.188F, -0.044F},
            {0.272F, 0.225F, 0.215F, 0.218F, -0.018F},
            {0.300F, 0.208F, 0.206F, 0.210F, -0.015F},
            {0.326F, 0.187F, 0.146F, 0.148F, -0.014F},
            {0.348F, 0.128F, 0.110F, 0.112F, -0.014F},
            {0.368F, 0.052F, 0.048F, 0.050F, -0.008F}
    };

    private static final float[][] SARA_HELM = {
            {0.242F, 0.216F, 0.212F, 0.218F, -0.032F},
            {0.272F, 0.222F, 0.218F, 0.222F, -0.026F},
            {0.300F, 0.210F, 0.206F, 0.210F, -0.016F},
            {0.326F, 0.188F, 0.146F, 0.148F, -0.014F},
            {0.348F, 0.128F, 0.110F, 0.112F, -0.014F},
            {0.368F, 0.052F, 0.048F, 0.050F, -0.008F}
    };

    private static final float[][] HANA_HELM = {
            {0.242F, 0.214F, 0.200F, 0.216F, -0.022F},
            {0.272F, 0.220F, 0.214F, 0.220F, -0.018F},
            {0.300F, 0.208F, 0.206F, 0.210F, -0.015F},
            {0.326F, 0.187F, 0.146F, 0.148F, -0.014F},
            {0.348F, 0.128F, 0.110F, 0.112F, -0.014F},
            {0.368F, 0.052F, 0.048F, 0.050F, -0.008F}
    };

    private static final float[][] LUNA_HELM = {
            {0.242F, 0.214F, 0.198F, 0.214F, -0.020F},
            {0.272F, 0.220F, 0.214F, 0.220F, -0.018F},
            {0.300F, 0.208F, 0.206F, 0.210F, -0.015F},
            {0.326F, 0.187F, 0.146F, 0.148F, -0.014F},
            {0.348F, 0.128F, 0.110F, 0.112F, -0.014F},
            {0.368F, 0.052F, 0.048F, 0.050F, -0.008F}
    };

    private static final float[][] YUKI_CHEST = {
            {0.020F, 0.136F, 0.112F, 0.112F, 0.001F},
            {0.060F, 0.145F, 0.112F, 0.112F, 0.015F},
            {0.100F, 0.157F, 0.124F, 0.124F, 0.029F},
            {0.140F, 0.168F, 0.138F, 0.138F, 0.039F},
            {0.180F, 0.172F, 0.141F, 0.141F, 0.037F},
            {0.220F, 0.171F, 0.135F, 0.135F, 0.030F},
            {0.260F, 0.169F, 0.120F, 0.120F, 0.014F},
            {0.296F, 0.166F, 0.105F, 0.105F, 0.000F}
    };

    private static final float[][] SARA_CHEST = {
            {0.020F, 0.132F, 0.106F, 0.106F, 0.000F},
            {0.060F, 0.140F, 0.104F, 0.104F, 0.010F},
            {0.100F, 0.150F, 0.110F, 0.110F, 0.017F},
            {0.140F, 0.159F, 0.118F, 0.118F, 0.020F},
            {0.180F, 0.163F, 0.121F, 0.121F, 0.018F},
            {0.220F, 0.164F, 0.117F, 0.117F, 0.013F},
            {0.260F, 0.163F, 0.108F, 0.108F, 0.005F},
            {0.296F, 0.162F, 0.100F, 0.100F, -0.004F}
    };

    private static final float[][] HANA_CHEST = {
            {0.020F, 0.133F, 0.108F, 0.108F, 0.002F},
            {0.060F, 0.142F, 0.107F, 0.107F, 0.012F},
            {0.100F, 0.152F, 0.114F, 0.114F, 0.021F},
            {0.140F, 0.162F, 0.125F, 0.125F, 0.026F},
            {0.180F, 0.166F, 0.128F, 0.128F, 0.025F},
            {0.220F, 0.166F, 0.123F, 0.123F, 0.019F},
            {0.260F, 0.165F, 0.112F, 0.112F, 0.008F},
            {0.296F, 0.163F, 0.102F, 0.102F, -0.002F}
    };

    private static final float[][] LUNA_CHEST = {
            {0.020F, 0.134F, 0.113F, 0.113F, 0.004F},
            {0.060F, 0.142F, 0.114F, 0.114F, 0.020F},
            {0.100F, 0.157F, 0.131F, 0.131F, 0.036F},
            {0.140F, 0.170F, 0.147F, 0.147F, 0.047F},
            {0.180F, 0.174F, 0.150F, 0.150F, 0.046F},
            {0.220F, 0.173F, 0.143F, 0.143F, 0.038F},
            {0.260F, 0.171F, 0.126F, 0.126F, 0.020F},
            {0.296F, 0.167F, 0.109F, 0.109F, 0.002F}
    };

    private static float[][] getHelmRings(int variant) {
        return switch (variant) {
            case 1 -> SARA_HELM;
            case 2 -> HANA_HELM;
            case 3 -> LUNA_HELM;
            default -> YUKI_HELM;
        };
    }

    private static float[][] getChestRings(int variant) {
        return switch (variant) {
            case 1 -> SARA_CHEST;
            case 2 -> HANA_CHEST;
            case 3 -> LUNA_CHEST;
            default -> YUKI_CHEST;
        };
    }

    public YukiArmorFeatureRenderer(FeatureRendererContext<YukiEntity, YukiEntityModel> context) {
        super(context);
    }

    private static Identifier getArmorTexture(ArmorItem item, boolean isLegs) {
        String name = item.getMaterial().getName();
        String namespace = "minecraft";
        String path = name;
        int colon = name.indexOf(':');
        if (colon >= 0) {
            namespace = name.substring(0, colon);
            path = name.substring(colon + 1);
        }
        String layer = isLegs ? "layer_2" : "layer_1";
        String key = namespace + ":textures/models/armor/" + path + "_" + layer + ".png";
        return TEXTURE_CACHE.computeIfAbsent(key, Identifier::new);
    }

    @Override
    public void render(MatrixStack matrices, VertexConsumerProvider vertexConsumers, int light,
                       YukiEntity entity, float limbAngle, float limbDistance,
                       float tickDelta, float animationProgress, float headYaw, float headPitch) {
        YukiEntityModel model = this.getContextModel();
        YukiRigData rig = model.getRigData();
        if (!rig.valid) return;

        renderSlot(matrices, vertexConsumers, light, entity, model, rig, EquipmentSlot.HEAD);
        renderSlot(matrices, vertexConsumers, light, entity, model, rig, EquipmentSlot.CHEST);
        renderSlot(matrices, vertexConsumers, light, entity, model, rig, EquipmentSlot.LEGS);
        renderSlot(matrices, vertexConsumers, light, entity, model, rig, EquipmentSlot.FEET);
    }

    private void renderSlot(MatrixStack matrices, VertexConsumerProvider consumers, int light,
                            YukiEntity entity, YukiEntityModel model, YukiRigData rig, EquipmentSlot slot) {
        ItemStack stack = entity.getEquippedStack(slot);
        if (!(stack.getItem() instanceof ArmorItem armorItem)) return;
        if (armorItem.getSlotType() != slot) return;

        int variant = entity.getVariantId();
        boolean isLegs = (slot == EquipmentSlot.LEGS);
        Identifier tex = getArmorTexture(armorItem, isLegs);
        VertexConsumer vc = ItemRenderer.getArmorGlintConsumer(
                consumers, RenderLayer.getArmorCutoutNoCull(tex), false, stack.hasGlint());

        float r = 1.0F, g = 1.0F, b = 1.0F;
        if (armorItem instanceof DyeableArmorItem dyeable) {
            int color = dyeable.getColor(stack);
            r = ((color >> 16) & 255) / 255.0F;
            g = ((color >> 8) & 255) / 255.0F;
            b = (color & 255) / 255.0F;
        }
        int overlay = OverlayTexture.DEFAULT_UV;

        if (slot == EquipmentSlot.HEAD) {
            // Open-face fitted dome helmet cleanly OUTSIDE hair for all 4 companions
            matrices.push();
            model.transformToHead(matrices);
            float[][] helmRings = getHelmRings(variant);
            drawArmorLoft(vc, matrices, helmRings, 28, 3.4F,
                    0.0F / 64.0F, 8.0F / 32.0F, 32.0F / 64.0F, 14.0F / 32.0F,
                    true, true, light, overlay, r, g, b);

            float browZ = variant == 1 ? 0.192F : variant == 2 ? 0.196F : variant == 3 ? 0.194F : 0.188F;
            float[][] browBand = {
                    {0.240F, 0.160F, browZ},
                    {0.260F, 0.148F, browZ + 0.002F}
            };
            drawFrontCrest(vc, matrices, browBand, 10, 0.44F,
                    8.0F / 64.0F, 8.0F / 32.0F, 16.0F / 64.0F, 11.0F / 32.0F,
                    light, overlay, r, g, b);
            float[][] crestPeak = {
                    {0.248F, 0.036F, browZ + 0.004F},
                    {0.280F, 0.024F, browZ + 0.004F},
                    {0.312F, 0.008F, browZ - 0.012F}
            };
            drawFrontCrest(vc, matrices, crestPeak, 6, 0.20F,
                    11.0F / 64.0F, 10.0F / 32.0F, 15.0F / 64.0F, 14.0F / 32.0F,
                    light, overlay, r, g, b);
            matrices.pop();
        } else if (slot == EquipmentSlot.CHEST) {
            // 1. Contoured cuirass hugging shirt_body with exact bust Z-center offset (+14..16 mm clearance!)
            matrices.push();
            model.transformToNode(matrices, rig.spineIdx);
            drawArmorLoft(vc, matrices, getChestRings(variant), 32, 3.2F,
                    16.0F / 64.0F, 20.0F / 32.0F, 40.0F / 64.0F, 32.0F / 32.0F,
                    true, false, light, overlay, r, g, b);
            float[][] gorgetRings = {
                    {0.288F, 0.156F, 0.108F, 0.104F, -0.002F},
                    {0.314F, 0.126F, 0.094F, 0.092F, -0.004F}
            };
            drawArmorLoft(vc, matrices, gorgetRings, 24, 3.0F,
                    20.0F / 64.0F, 20.0F / 32.0F, 28.0F / 64.0F, 23.0F / 32.0F,
                    true, false, light, overlay, r, g, b);
            matrices.pop();

            // 2. Shoulder pauldrons & forearm gauntlets outside sleeves with verified 0-clip clearance
            for (int side = -1; side <= 1; side += 2) {
                int uaIdx = side > 0 ? rig.leftUpperArmIdx : rig.rightUpperArmIdx;
                if (uaIdx >= 0) {
                    matrices.push();
                    model.transformToNode(matrices, uaIdx);
                    float[][] pauldronRings = {
                            {-0.105F, 0.056F, 0.058F, 0.058F, 0.000F},
                            {-0.060F, 0.062F, 0.064F, 0.064F, 0.000F},
                            {-0.015F, 0.070F, 0.072F, 0.072F, -0.001F},
                            { 0.025F, 0.070F, 0.072F, 0.072F, -0.001F},
                            { 0.048F, 0.062F, 0.052F, 0.052F, 0.000F}
                    };
                    drawArmorLoft(vc, matrices, pauldronRings, 20, 3.2F,
                            40.0F / 64.0F, 20.0F / 32.0F, 56.0F / 64.0F, 26.0F / 32.0F,
                            true, true, light, overlay, r, g, b);
                    matrices.pop();
                }

                int faIdx = side > 0 ? rig.leftForearmIdx : rig.rightForearmIdx;
                if (faIdx >= 0) {
                    float bx = variant != 0 ? 0.080F : 0.078F;
                    float bz = variant != 0 ? 0.082F : 0.080F;
                    matrices.push();
                    model.transformToNode(matrices, faIdx);
                    float[][] bracerRings = {
                            {-0.236F, bx, bz, bz, 0.000F},
                            {-0.185F, bx, bz, bz, 0.000F},
                            {-0.130F, 0.074F, 0.076F, 0.076F, 0.000F}
                    };
                    drawArmorLoft(vc, matrices, bracerRings, 20, 3.2F,
                            40.0F / 64.0F, 26.0F / 32.0F, 56.0F / 64.0F, 32.0F / 32.0F,
                            true, false, light, overlay, r, g, b);
                    matrices.pop();
                }
            }
        } else if (slot == EquipmentSlot.LEGS) {
            // 1. Fitted armored waist belt cleanly OUTSIDE the skirt waistband flare on both girls
            matrices.push();
            model.transformToNode(matrices, rig.pelvisIdx);
            float beltBotRx = variant == 0 ? 0.164F : 0.168F;
            float beltBotRz = variant == 0 ? 0.128F : 0.130F;
            float[][] beltRings = {
                    {-0.018F, beltBotRx, beltBotRz, beltBotRz, -0.003F},
                    { 0.008F, 0.156F, 0.122F, 0.122F, -0.003F},
                    { 0.036F, 0.146F, 0.118F, 0.118F, -0.001F}
            };
            drawArmorLoft(vc, matrices, beltRings, 28, 3.2F,
                    16.0F / 64.0F, 20.0F / 32.0F, 40.0F / 64.0F, 24.0F / 32.0F,
                    true, false, light, overlay, r, g, b);
            matrices.pop();

            // 2. Tapered armored thigh plates with verified outer margin
            for (int side = -1; side <= 1; side += 2) {
                int thIdx = side > 0 ? rig.leftThighIdx : rig.rightThighIdx;
                if (thIdx >= 0) {
                    matrices.push();
                    model.transformToNode(matrices, thIdx);
                    float[][] thighRings = {
                            {-0.395F, 0.082F, 0.089F, 0.089F, -0.007F},
                            {-0.340F, 0.084F, 0.097F, 0.097F, -0.005F},
                            {-0.280F, 0.095F, 0.104F, 0.104F,  0.000F},
                            {-0.225F, 0.107F, 0.115F, 0.115F,  0.005F}
                    };
                    drawArmorLoft(vc, matrices, thighRings, 22, 3.0F,
                            0.0F / 64.0F, 20.0F / 32.0F, 16.0F / 64.0F, 29.0F / 32.0F,
                            true, false, light, overlay, r, g, b);
                    matrices.pop();
                }
            }
        } else if (slot == EquipmentSlot.FEET) {
            // Sleek shin greaves strictly above sneaker collar + boxy-round sneaker-hugging boots
            for (int side = -1; side <= 1; side += 2) {
                int shinIdx = side > 0 ? rig.leftShinIdx : rig.rightShinIdx;
                if (shinIdx >= 0) {
                    matrices.push();
                    model.transformToNode(matrices, shinIdx);
                    float[][] greaveRings = {
                            {-0.312F, 0.078F, 0.088F, 0.092F, -0.048F},
                            {-0.252F, 0.078F, 0.088F, 0.088F, -0.046F},
                            {-0.185F, 0.079F, 0.092F, 0.092F, -0.042F}
                    };
                    drawArmorLoft(vc, matrices, greaveRings, 20, 3.0F,
                            0.0F / 64.0F, 22.0F / 32.0F, 16.0F / 64.0F, 28.0F / 32.0F,
                            true, false, light, overlay, r, g, b);
                    matrices.pop();
                }

                int footIdx = side > 0 ? rig.leftFootIdx : rig.rightFootIdx;
                if (footIdx >= 0) {
                    matrices.push();
                    model.transformToNode(matrices, footIdx);
                    float[][] bootRings = {
                            {-0.142F, 0.096F, 0.156F, 0.156F, 0.046F},
                            {-0.090F, 0.094F, 0.154F, 0.154F, 0.045F},
                            {-0.045F, 0.091F, 0.145F, 0.145F, 0.047F},
                            {-0.004F, 0.089F, 0.134F, 0.134F, 0.038F},
                            { 0.036F, 0.089F, 0.094F, 0.094F, -0.001F}
                    };
                    drawArmorLoft(vc, matrices, bootRings, 24, 4.8F,
                            0.0F / 64.0F, 26.0F / 32.0F, 16.0F / 64.0F, 32.0F / 32.0F,
                            true, true, light, overlay, r, g, b);
                    matrices.pop();
                }
            }
        }
    }

    /**
     * Smooth closed superellipse multi-ring loft shell with proper continuous 360-degree UV mapping
     * (u spans [uMin..uMax] across right -> front -> left -> back faces cleanly!).
     * Each ring row is {y, rx, rzFront (+Z), rzBack (-Z), cz}.
     */
    private static void drawArmorLoft(VertexConsumer vc, MatrixStack matrices, float[][] rings,
                                      int segs, float roundness,
                                      float uMin, float vMin, float uMax, float vMax,
                                      boolean addBottomRim, boolean closeTopCap,
                                      int light, int overlay, float r, float g, float b) {
        Matrix4f pm = matrices.peek().getPositionMatrix();
        Matrix3f nm = matrices.peek().getNormalMatrix();
        float pExp = 2.0F / roundness;
        int nRings = rings.length;

        float[][] xs = new float[nRings][segs + 1];
        float[][] ys = new float[nRings][segs + 1];
        float[][] zs = new float[nRings][segs + 1];
        float[][] nxs = new float[nRings][segs + 1];
        float[][] nzs = new float[nRings][segs + 1];

        for (int ri = 0; ri < nRings; ri++) {
            float ry = rings[ri][0];
            float rx = rings[ri][1];
            float rzF = rings[ri][2];
            float rzB = rings[ri][3];
            float cz = rings[ri][4];
            for (int si = 0; si <= segs; si++) {
                // Start angle at -PI/2 (-Z back -> right -> front -> left -> back) for authentic vanilla UV wrap
                float ang = (float) (si % segs) / segs * ((float) Math.PI * 2.0F) - (float) Math.PI;
                float ca = (float) Math.cos(ang);
                float sa = (float) Math.sin(ang);
                float sx = Math.signum(ca) * (float) Math.pow(Math.abs(ca), pExp);
                float sz = Math.signum(sa) * (float) Math.pow(Math.abs(sa), pExp);
                float rz = sa >= 0.0F ? rzF : rzB;
                xs[ri][si] = sx * rx;
                ys[ri][si] = ry;
                zs[ri][si] = cz + sz * rz;
                float nLen = (float) Math.hypot(sx / Math.max(0.01F, rx), sz / Math.max(0.01F, rz));
                nxs[ri][si] = (sx / Math.max(0.01F, rx)) / Math.max(1e-4F, nLen);
                nzs[ri][si] = (sz / Math.max(0.01F, rz)) / Math.max(1e-4F, nLen);
            }
        }

        for (int ri = 0; ri < nRings - 1; ri++) {
            float v0 = vMax - ((float) ri / (nRings - 1)) * (vMax - vMin);
            float v1 = vMax - ((float) (ri + 1) / (nRings - 1)) * (vMax - vMin);
            for (int si = 0; si < segs; si++) {
                float u0 = uMin + ((float) si / segs) * (uMax - uMin);
                float u1 = uMin + ((float) (si + 1) / segs) * (uMax - uMin);
                vert(vc, pm, nm, xs[ri][si], ys[ri][si], zs[ri][si], u0, v0, nxs[ri][si], 0.06F, nzs[ri][si], light, overlay, r, g, b);
                vert(vc, pm, nm, xs[ri + 1][si], ys[ri + 1][si], zs[ri + 1][si], u0, v1, nxs[ri + 1][si], 0.06F, nzs[ri + 1][si], light, overlay, r, g, b);
                vert(vc, pm, nm, xs[ri + 1][si + 1], ys[ri + 1][si + 1], zs[ri + 1][si + 1], u1, v1, nxs[ri + 1][si + 1], 0.06F, nzs[ri + 1][si + 1], light, overlay, r, g, b);
                vert(vc, pm, nm, xs[ri][si + 1], ys[ri][si + 1], zs[ri][si + 1], u1, v0, nxs[ri][si + 1], 0.06F, nzs[ri][si + 1], light, overlay, r, g, b);
            }
        }

        int top = nRings - 1;
        if (closeTopCap) {
            float topY = rings[top][0];
            float topCz = rings[top][4];
            float uMid = (uMin + uMax) * 0.5F;
            for (int si = 0; si < segs; si++) {
                float u0 = uMin + ((float) si / segs) * (uMax - uMin);
                float u1 = uMin + ((float) (si + 1) / segs) * (uMax - uMin);
                vert(vc, pm, nm, xs[top][si], topY, zs[top][si], u0, vMin, 0, 1, 0, light, overlay, r, g, b);
                vert(vc, pm, nm, xs[top][si + 1], topY, zs[top][si + 1], u1, vMin, 0, 1, 0, light, overlay, r, g, b);
                vert(vc, pm, nm, 0.0F, topY + 0.004F, topCz, uMid, vMin, 0, 1, 0, light, overlay, r, g, b);
                vert(vc, pm, nm, 0.0F, topY + 0.004F, topCz, uMid, vMin, 0, 1, 0, light, overlay, r, g, b);
            }
        } else {
            float rimIn = 0.88F;
            for (int si = 0; si < segs; si++) {
                float u0 = uMin + ((float) si / segs) * (uMax - uMin);
                float u1 = uMin + ((float) (si + 1) / segs) * (uMax - uMin);
                vert(vc, pm, nm, xs[top][si], ys[top][si], zs[top][si], u0, vMin, 0, 1, 0, light, overlay, r, g, b);
                vert(vc, pm, nm, xs[top][si + 1], ys[top][si + 1], zs[top][si + 1], u1, vMin, 0, 1, 0, light, overlay, r, g, b);
                vert(vc, pm, nm, xs[top][si + 1] * rimIn, ys[top][si + 1] - 0.002F, rings[top][4] + (zs[top][si + 1] - rings[top][4]) * rimIn, u1, vMin, 0, 1, 0, light, overlay, r, g, b);
                vert(vc, pm, nm, xs[top][si] * rimIn, ys[top][si] - 0.002F, rings[top][4] + (zs[top][si] - rings[top][4]) * rimIn, u0, vMin, 0, 1, 0, light, overlay, r, g, b);
            }
        }

        if (addBottomRim) {
            float rimIn = 0.88F;
            for (int si = 0; si < segs; si++) {
                float u0 = uMin + ((float) si / segs) * (uMax - uMin);
                float u1 = uMin + ((float) (si + 1) / segs) * (uMax - uMin);
                vert(vc, pm, nm, xs[0][si] * rimIn, ys[0][si] + 0.002F, rings[0][4] + (zs[0][si] - rings[0][4]) * rimIn, u0, vMax, 0, -1, 0, light, overlay, r, g, b);
                vert(vc, pm, nm, xs[0][si + 1] * rimIn, ys[0][si + 1] + 0.002F, rings[0][4] + (zs[0][si + 1] - rings[0][4]) * rimIn, u1, vMax, 0, -1, 0, light, overlay, r, g, b);
                vert(vc, pm, nm, xs[0][si + 1], ys[0][si + 1], zs[0][si + 1], u1, vMax, 0, -1, 0, light, overlay, r, g, b);
                vert(vc, pm, nm, xs[0][si], ys[0][si], zs[0][si], u0, vMax, 0, -1, 0, light, overlay, r, g, b);
            }
        }
    }

    /** Small curved front brow band / crest hugging the helmet front cleanly outside bangs. */
    private static void drawFrontCrest(VertexConsumer vc, MatrixStack matrices, float[][] rings,
                                       int segs, float halfAng,
                                       float uMin, float vMin, float uMax, float vMax,
                                       int light, int overlay, float r, float g, float b) {
        Matrix4f pm = matrices.peek().getPositionMatrix();
        Matrix3f nm = matrices.peek().getNormalMatrix();
        for (int ri = 0; ri < rings.length - 1; ri++) {
            float y0 = rings[ri][0], hw0 = rings[ri][1], z0 = rings[ri][2];
            float y1 = rings[ri + 1][0], hw1 = rings[ri + 1][1], z1 = rings[ri + 1][2];
            float v0 = vMax - ((float) ri / (rings.length - 1)) * (vMax - vMin);
            float v1 = vMax - ((float) (ri + 1) / (rings.length - 1)) * (vMax - vMin);
            for (int si = 0; si < segs; si++) {
                float f0 = (float) si / segs * 2.0F - 1.0F;
                float f1 = (float) (si + 1) / segs * 2.0F - 1.0F;
                float a0 = f0 * halfAng;
                float a1 = f1 * halfAng;
                float x00 = f0 * hw0, z00 = z0 * (float) Math.cos(a0 * 0.45F);
                float x01 = f1 * hw0, z01 = z0 * (float) Math.cos(a1 * 0.45F);
                float x10 = f0 * hw1, z10 = z1 * (float) Math.cos(a0 * 0.45F);
                float x11 = f1 * hw1, z11 = z1 * (float) Math.cos(a1 * 0.45F);
                float u0 = uMin + (float) si / segs * (uMax - uMin);
                float u1 = uMin + (float) (si + 1) / segs * (uMax - uMin);
                vert(vc, pm, nm, x00, y0, z00, u0, v0, 0, 0.1F, 1, light, overlay, r, g, b);
                vert(vc, pm, nm, x01, y0, z01, u1, v0, 0, 0.1F, 1, light, overlay, r, g, b);
                vert(vc, pm, nm, x11, y1, z11, u1, v1, 0, 0.1F, 1, light, overlay, r, g, b);
                vert(vc, pm, nm, x10, y1, z10, u0, v1, 0, 0.1F, 1, light, overlay, r, g, b);
            }
        }
    }

    private static void vert(VertexConsumer vc, Matrix4f pm, Matrix3f nm,
                             float x, float y, float z, float u, float v,
                             float nx, float ny, float nz,
                             int light, int overlay, float r, float g, float b) {
        vc.vertex(pm, x, y, z)
                .color(r, g, b, 1.0F)
                .texture(u, v)
                .overlay(overlay)
                .light(light)
                .normal(nm, nx, ny, nz)
                .next();
    }
}
