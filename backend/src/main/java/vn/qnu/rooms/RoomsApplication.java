package vn.qnu.rooms;

import java.util.*;
import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.http.HttpStatus;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.userdetails.*;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.HttpStatusEntryPoint;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;

@SpringBootApplication
public class RoomsApplication {

  public static void main(String[] args) {
    TimeZone.setDefault(TimeZone.getTimeZone("Asia/Ho_Chi_Minh"));
    SpringApplication.run(RoomsApplication.class, args);
  }

  @Bean
  BCryptPasswordEncoder encoder() {
    return new BCryptPasswordEncoder();
  }

  @Bean
  UserDetailsService users(Accounts users) {
    return name -> {
      Account a = users
        .findByUsername(name)
        .orElseThrow(() -> new UsernameNotFoundException("Không tìm thấy"));
      return User.withUsername(a.username).password(a.hash).roles(a.role).disabled(!a.enabled).build();
    };
  }

  @Bean
  SecurityFilterChain chain(HttpSecurity http, Store store) throws Exception {
    return http
      .csrf(c -> c.csrfTokenRequestHandler(new CsrfTokenRequestAttributeHandler()))
      .authorizeHttpRequests(c ->
        c
          .requestMatchers("/api/session")
          .permitAll()
          .requestMatchers("/api/**")
          .authenticated()
          .anyRequest()
          .permitAll()
      )
      .exceptionHandling(c -> c.authenticationEntryPoint(new HttpStatusEntryPoint(HttpStatus.UNAUTHORIZED)))
      .formLogin(f ->
        f
          .loginProcessingUrl("/login")
          .successHandler((req, res, auth) -> {
            store.logLogin(auth.getName(), "Đăng nhập");
            res.setStatus(204);
          })
          .failureHandler((req, res, ex) -> res.setStatus(401))
      )
      .logout(l ->
        l.logoutUrl("/logout").logoutSuccessHandler((req, res, auth) -> {
          if (auth != null) store.logLogin(auth.getName(), "Đăng xuất");
          res.setStatus(204);
        })
      )
      .build();
  }
}
