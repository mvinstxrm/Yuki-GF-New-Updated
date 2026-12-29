package com.yukicompanion.client.render;

import com.yukicompanion.client.model.YukiEntityModel;
import com.yukicompanion.client.model.YukiRigData;
import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.render.VertexConsumerProvider;
import net.minecraft.client.render.entity.feature.FeatureRenderer;
import net.minecraft.client.render.entity.feature.FeatureRendererContext;
import net.minecraft.client.render.item.HeldItemRenderer;
import net.minecraft.client.render.model.json.ModelTransformationMode;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.item.ItemStack;
import net.minecraft.util.math.RotationAxis;

/**
 * Displays a non-tool item in Yuki's free left hand while she examines it
 * after picking it up from the ground, before tucking it into her inventory.
 */
public class YukiInspectItemFeatureRenderer extends FeatureRenderer<YukiEntity, YukiEntityModel> {
    private final HeldItemRenderer heldItemRenderer;

    public YukiInspectItemFeatureRenderer(FeatureRendererContext<YukiEntity, YukiEntityModel> context,
                                          HeldItemRenderer heldItemRenderer) {
        super(context);
        this.heldItemRenderer = heldItemRenderer;
    }

    @Override
    public void render(MatrixStack matrices, VertexConsumerProvider vertexConsumers, int light,
                       YukiEntity entity, float limbAngle, float limbDistance,
                       float tickDelta, float animationProgress, float headYaw, float headPitch) {
        if (entity.getInspectTicks() <= 0) return;
        ItemStack stack = entity.getInspectStack();
        if (stack.isEmpty()) return;

        YukiEntityModel model = this.getContextModel();
        YukiRigData rig = model.getRigData();
        if (!rig.valid || rig.leftHandIdx < 0) return;

        matrices.push();
        model.transformToNode(matrices, rig.leftHandIdx);
        matrices.translate(-0.005F, -0.044F, 0.012F);
        // Convert Three.js hand space (+Y up, +Z fwd) -> vanilla arm space (+Y down, -Z fwd)
        matrices.scale(1.0F, -1.0F, -1.0F);
        matrices.multiply(RotationAxis.POSITIVE_X.rotationDegrees(-82.0F));
        matrices.multiply(RotationAxis.POSITIVE_Y.rotationDegrees(180.0F));
        matrices.scale(0.42F, 0.42F, 0.42F);
        this.heldItemRenderer.renderItem(
                entity, stack, ModelTransformationMode.THIRD_PERSON_LEFT_HAND, true,
                matrices, vertexConsumers, light);
        matrices.pop();
    }
}
