package com.yukicompanion.client.render;

import com.yukicompanion.YukiCompanionMod;
import com.yukicompanion.client.model.YukiEntityModel;
import com.yukicompanion.client.model.YukiRigData;
import com.yukicompanion.entity.YukiEntity;
import net.minecraft.client.render.entity.EntityRendererFactory;
import net.minecraft.client.render.entity.MobEntityRenderer;
import net.minecraft.client.util.math.MatrixStack;
import net.minecraft.util.Identifier;

public class LunaEntityRenderer extends MobEntityRenderer<YukiEntity, YukiEntityModel> {
    private static final Identifier WHITE_TEX =
            new Identifier(YukiCompanionMod.MOD_ID, "textures/entity/yuki_white.png");

    public LunaEntityRenderer(EntityRendererFactory.Context context) {
        super(context, new YukiEntityModel(YukiRigData.loadLuna(), 3), 0.38F);
        this.addFeature(new YukiFaceFeatureRenderer(this));
        this.addFeature(new YukiArmorFeatureRenderer(this));
        this.addFeature(new YukiHeldItemFeatureRenderer(this, context.getHeldItemRenderer()));
        this.addFeature(new YukiInspectItemFeatureRenderer(this, context.getHeldItemRenderer()));
        this.addFeature(new YukiSleepZFeatureRenderer(this));
    }

    @Override
    protected void scale(YukiEntity entity, MatrixStack matrices, float amount) {
        matrices.scale(1.053F, 1.053F, 1.053F); // Tall 1.79m graceful silhouette flush on ground!
    }

    @Override
    public Identifier getTexture(YukiEntity entity) {
        return WHITE_TEX;
    }
}
