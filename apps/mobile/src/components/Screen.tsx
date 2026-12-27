import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

type ScreenProps = {
  children: ReactNode;
  scroll?: boolean;
  edges?: readonly Edge[];
};

export function Screen({ children, scroll = true, edges = ['top', 'bottom'] }: ScreenProps) {
  const content = (
    <View className="w-full max-w-[720px] self-center">
      {children}
    </View>
  );

  return (
    <SafeAreaView edges={edges} className="flex-1 bg-cream">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        {scroll ? (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
            automaticallyAdjustKeyboardInsets
            contentContainerClassName="grow px-5 py-5"
            showsVerticalScrollIndicator={false}
          >
            {content}
          </ScrollView>
        ) : (
          <View className="flex-1 px-5 py-5">{content}</View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
